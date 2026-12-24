import {
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import type { ClientInput, LenderResult } from '../calculator/calculator';
import { CalculatorService } from '../calculator/calculator.service';
import {
  mergeInputs,
  parseOverrides,
  validateMergedInput,
} from './calculate-overrides';
import {
  CALCULATE_TOOL,
  CALCULATE_TOOL_NAME,
  MAX_TOOL_ROUNDS,
  PROMPT_VERSION,
  SYSTEM_PROMPT,
} from './chat-prompt';
import type { ChatDto } from './chat.dto';
import { LlmService } from './llm.service';

export interface ChatToolResult {
  name: typeof CALCULATE_TOOL_NAME;
  inputs: ClientInput;
  results: LenderResult[];
}

export interface ChatResponse {
  reply: string;
  toolResults: ChatToolResult[];
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly calculator: CalculatorService,
    private readonly llm: LlmService,
  ) {}

  async chat(body: ChatDto): Promise<ChatResponse> {
    const last = body.messages[body.messages.length - 1];
    if (last.role !== 'user') {
      throw new BadRequestException('The last message must be from the user');
    }
    if (!this.llm.isConfigured()) {
      throw new ServiceUnavailableException(
        'The assistant is not configured. The calculator still works.',
      );
    }

    const started = Date.now();
    const timeoutMs = this.llm.timeoutMs();
    const deadline = started + timeoutMs;
    const toolsUsed: string[] = [];
    const toolResults: ChatToolResult[] = [];
    let promptTokens = 0;
    let completionTokens = 0;
    let totalTokens = 0;
    let toolRounds = 0;
    let retriedMissingTool = false;
    let retriedRanking = false;
    let retriedLimitMixup = false;
    let retriedCardWhatIf = false;
    let retriedPayoffWhatIf = false;
    let retriedChangeDirection = false;
    let usedCalculatorFallback = false;
    const question = last.content;

    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...body.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    ];

    try {
      while (true) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          throw new GatewayTimeoutException(
            'The assistant took too long to respond. Try again. The calculator still works.',
          );
        }

        const completion = await this.llm.complete({
          messages,
          tools: [CALCULATE_TOOL],
          timeoutMs: remaining,
        });
        promptTokens += completion.usage.promptTokens;
        completionTokens += completion.usage.completionTokens;
        totalTokens += completion.usage.totalTokens;

        if (completion.toolCalls.length === 0) {
          const reply =
            completion.content?.trim() ||
            'I could not produce an answer. Ask about this calculator scenario.';
          if (
            toolsUsed.length === 0 &&
            !retriedMissingTool &&
            (looksLikeBorrowingFigures(reply) || questionNeedsCalculator(question))
          ) {
            retriedMissingTool = true;
            messages.push({
              role: 'system',
              content:
                'Call calculate_borrowing_power before quoting any borrowing figure. Then answer using only those results.',
            });
            continue;
          }

          if (
            toolsUsed.length === 0 &&
            retriedMissingTool &&
            !usedCalculatorFallback &&
            questionNeedsCalculator(question)
          ) {
            usedCalculatorFallback = true;
            const fallback = await this.calculatorFallback(question, body.inputs);
            toolResults.push(fallback.result);
            toolsUsed.push(CALCULATE_TOOL_NAME);
            messages.push({
              role: 'system',
              content: `The calculator has already returned these results. Use only these figures. If the question needs a different what-if, call calculate_borrowing_power with the changed inputs.\n${JSON.stringify(fallback.body)}`,
            });
            continue;
          }

          const rankingFix = rankingCorrection(question, reply, toolResults);
          if (rankingFix && !retriedRanking) {
            retriedRanking = true;
            messages.push({ role: 'assistant', content: reply });
            messages.push({
              role: 'system',
              content: rankingFix.instruction,
            });
            continue;
          }

          if (confusesLimits(reply) && !retriedLimitMixup) {
            retriedLimitMixup = true;
            messages.push({ role: 'assistant', content: reply });
            messages.push({
              role: 'system',
              content:
                'That explanation mixed up the limits. A DTI limit is gross annual income times max DTI, minus existing loan balances. A servicing limit comes from monthly surplus. Restate the answer using only the calculator results and those definitions.',
            });
            continue;
          }

          const cardLimit = requestedCardLimit(question);
          const latest = toolResults[toolResults.length - 1];
          if (
            cardLimit !== null &&
            latest &&
            latest.inputs.creditCardLimits !== cardLimit
          ) {
            if (!retriedCardWhatIf) {
              retriedCardWhatIf = true;
              messages.push({ role: 'assistant', content: reply });
              messages.push({
                role: 'system',
                content: `The question asks for credit card limits of ${cardLimit}. Call calculate_borrowing_power with creditCardLimits set to ${cardLimit}, then answer using those results.`,
              });
              continue;
            }

            return this.whatIfFallback({
              question,
              current: body.inputs,
              toolResults,
              toolsUsed,
              started,
              promptTokens,
              completionTokens,
              totalTokens,
              label: `Updated calculator results with credit card limits of $${cardLimit.toLocaleString('en-AU')}`,
            });
          }

          if (
            isPayoffQuestion(question) &&
            !requestedPayoff(question, body.inputs) &&
            looksLikeBorrowingFigures(reply) &&
            !asksForPayoffAmounts(reply)
          ) {
            if (!retriedPayoffWhatIf) {
              retriedPayoffWhatIf = true;
              messages.push({ role: 'assistant', content: reply });
              messages.push({
                role: 'system',
                content:
                  'The broker asked to pay off a loan but did not give both the monthly repayment and the outstanding balance. Ask for both amounts. Do not quote borrowing figures as the payoff result.',
              });
              continue;
            }

            this.logChat({
              tools: toolsUsed,
              latencyMs: Date.now() - started,
              promptTokens,
              completionTokens,
              totalTokens,
              outcome: 'ok',
            });
            return {
              reply:
                'To calculate paying off the loan, I need both the monthly repayment and the outstanding balance.',
              toolResults,
            };
          }

          const payoff = requestedPayoff(question, body.inputs);
          if (
            payoff &&
            latest &&
            (latest.inputs.monthlyLoanRepayments !==
              payoff.monthlyLoanRepayments ||
              latest.inputs.loanBalances !== payoff.loanBalances)
          ) {
            if (!retriedPayoffWhatIf) {
              retriedPayoffWhatIf = true;
              messages.push({ role: 'assistant', content: reply });
              messages.push({
                role: 'system',
                content: `The question pays off a loan. Call calculate_borrowing_power with monthlyLoanRepayments set to ${payoff.monthlyLoanRepayments} and loanBalances set to ${payoff.loanBalances}, then answer using those results. Do not quote the current scenario figures as the what-if result.`,
              });
              continue;
            }

            return this.whatIfFallback({
              question,
              current: body.inputs,
              toolResults,
              toolsUsed,
              started,
              promptTokens,
              completionTokens,
              totalTokens,
              label:
                'Updated calculator results after paying off the loan',
            });
          }

          if (latest && (cardLimit !== null || payoff)) {
            const baseline = await this.baselineResults(body.inputs, toolResults);
            if (
              misstatesChange(reply, baseline, latest.results) ||
              omitsUpdatedFigures(reply, baseline, latest.results)
            ) {
              if (!retriedChangeDirection) {
                retriedChangeDirection = true;
                messages.push({ role: 'assistant', content: reply });
                messages.push({
                  role: 'system',
                  content:
                    'That answer did not describe the what-if correctly. Quote each lender’s latest maximum borrowing and limit, and say whether it went up, down, or stayed the same compared with the current scenario. Use only the latest calculator results.',
                });
                continue;
              }

              return this.whatIfFallback({
                question,
                current: body.inputs,
                toolResults,
                toolsUsed,
                started,
                promptTokens,
                completionTokens,
                totalTokens,
                label: cardLimit !== null
                  ? `Updated calculator results with credit card limits of $${cardLimit.toLocaleString('en-AU')}`
                  : 'Updated calculator results after paying off the loan',
              });
            }
          }

          const finalReply = rankingFix ? rankingFix.fallback : reply;
          this.logChat({
            tools: toolsUsed,
            latencyMs: Date.now() - started,
            promptTokens,
            completionTokens,
            totalTokens,
            outcome: 'ok',
          });
          return { reply: finalReply, toolResults };
        }

        if (toolRounds >= MAX_TOOL_ROUNDS) {
          const reply =
            'I reached the limit of calculator lookups for this question. Ask a simpler what-if and I will try again.';
          this.logChat({
            tools: toolsUsed,
            latencyMs: Date.now() - started,
            promptTokens,
            completionTokens,
            totalTokens,
            outcome: 'tool_round_limit',
          });
          return { reply, toolResults };
        }

        messages.push({
          role: 'assistant',
          content: completion.content,
          tool_calls: completion.toolCalls.map((call) => ({
            id: call.id,
            type: 'function' as const,
            function: { name: call.name, arguments: call.arguments },
          })),
        });

        for (const call of completion.toolCalls) {
          toolsUsed.push(call.name);
          const toolPayload = await this.runTool(call.name, call.arguments, body.inputs);
          if (toolPayload.ok && toolPayload.result) {
            toolResults.push(toolPayload.result);
          }
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify(toolPayload.body),
          });
        }

        toolRounds += 1;
      }
    } catch (error) {
      this.logChat({
        tools: toolsUsed,
        latencyMs: Date.now() - started,
        promptTokens,
        completionTokens,
        totalTokens,
        outcome: 'error',
      });
      throw error;
    }
  }

  private async runTool(
    name: string,
    rawArguments: string,
    current: ClientInput,
  ): Promise<{
    ok: boolean;
    result?: ChatToolResult;
    body: unknown;
  }> {
    if (name !== CALCULATE_TOOL_NAME) {
      return { ok: false, body: { error: `Unknown tool: ${name}` } };
    }

    let parsed: unknown = {};
    if (rawArguments.trim()) {
      try {
        parsed = JSON.parse(rawArguments) as unknown;
      } catch {
        return {
          ok: false,
          body: { error: 'Tool arguments were not valid JSON.' },
        };
      }
    }

    const overrides = await parseOverrides(parsed);
    if ('error' in overrides) {
      return { ok: false, body: { error: overrides.error } };
    }

    const merged = mergeInputs(current, overrides.overrides);
    const mergedError = await validateMergedInput(merged);
    if (mergedError) {
      return { ok: false, body: { error: mergedError } };
    }

    const calculated = await this.calculator.calculate(merged);
    const result: ChatToolResult = {
      name: CALCULATE_TOOL_NAME,
      inputs: merged,
      results: calculated.results,
    };
    return {
      ok: true,
      result,
      body: {
        inputs: merged,
        results: calculated.results.map((row) => ({
          lender: row.lender,
          maxBorrowing: row.maxBorrowing,
          limitApplied: row.limitApplied,
          monthlyRepayment: row.monthlyRepayment,
          expensesUsed: row.expensesUsed,
          surplus: row.surplus,
          servicingLimit: row.servicingLimit,
          dtiLimit: row.dtiLimit,
        })),
      },
    };
  }

  private async baselineResults(
    current: ClientInput,
    toolResults: ChatToolResult[],
  ): Promise<LenderResult[]> {
    const existing = toolResults.find((row) => sameInputs(row.inputs, current));
    if (existing) return existing.results;
    const calculated = await this.calculator.calculate(current);
    return calculated.results;
  }

  private async whatIfFallback(input: {
    question: string;
    current: ClientInput;
    toolResults: ChatToolResult[];
    toolsUsed: string[];
    started: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    label: string;
  }): Promise<ChatResponse> {
    const baseline = await this.baselineResults(input.current, input.toolResults);
    const fallback = await this.calculatorFallback(input.question, input.current);
    input.toolResults.push(fallback.result);
    this.logChat({
      tools: input.toolsUsed,
      latencyMs: Date.now() - input.started,
      promptTokens: input.promptTokens,
      completionTokens: input.completionTokens,
      totalTokens: input.totalTokens,
      outcome: 'ok',
    });
    return {
      reply: `${input.label}:\n${changeSummary(baseline, fallback.result.results)}`,
      toolResults: input.toolResults,
    };
  }

  private async calculatorFallback(
    question: string,
    current: ClientInput,
  ): Promise<{ result: ChatToolResult; body: unknown }> {
    const overrides = inferOverrides(question, current);
    const merged = mergeInputs(current, overrides);
    const calculated = await this.calculator.calculate(merged);
    const result: ChatToolResult = {
      name: CALCULATE_TOOL_NAME,
      inputs: merged,
      results: calculated.results,
    };
    return {
      result,
      body: {
        inputs: merged,
        results: calculated.results.map((row) => ({
          lender: row.lender,
          maxBorrowing: row.maxBorrowing,
          limitApplied: row.limitApplied,
          monthlyRepayment: row.monthlyRepayment,
        })),
      },
    };
  }

  private logChat(entry: {
    tools: string[];
    latencyMs: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    outcome: string;
  }): void {
    this.logger.log({
      message: 'Chat completed',
      promptVersion: PROMPT_VERSION,
      tools: entry.tools,
      latencyMs: entry.latencyMs,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      totalTokens: entry.totalTokens,
      outcome: entry.outcome,
    });
  }
}

function looksLikeBorrowingFigures(text: string): boolean {
  return /\$\s?\d|\b\d{1,3}(?:,\d{3})+\b|\b\d{4,}\b/.test(text);
}

function requestedCardLimit(question: string): number | null {
  if (!/credit card/i.test(question)) return null;

  const nearCard =
    question.match(
      /credit card(?:\s+limit)?[^\d$]{0,48}\$\s*([\d,]+(?:\.\d{1,2})?)/i,
    ) ??
    question.match(
      /\$\s*([\d,]+(?:\.\d{1,2})?)[^\n.]{0,24}credit card/i,
    );
  if (nearCard) return parseMoney(nearCard[1]);

  const amounts = [...question.matchAll(/\$\s*([\d,]+(?:\.\d{1,2})?)/g)]
    .map((match) => parseMoney(match[1]))
    .filter((amount): amount is number => amount !== null);
  return amounts.length === 1 ? amounts[0] : null;
}

function inferOverrides(
  question: string,
  current: ClientInput,
): Partial<ClientInput> {
  const amount = requestedCardLimit(question);
  const payoff = requestedPayoff(question, current);
  return {
    ...(amount === null ? {} : { creditCardLimits: amount }),
    ...(payoff ?? {}),
  };
}

function parseMoney(raw: string): number | null {
  const amount = Number(raw.replace(/,/g, ''));
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function requestedPayoff(
  question: string,
  current: ClientInput,
): Pick<ClientInput, 'monthlyLoanRepayments' | 'loanBalances'> | null {
  if (!isPayoffQuestion(question)) return null;

  const repaymentMatch =
    question.match(
      /repay(?:ment)?s?[^\d$]{0,40}\$\s*([\d,]+(?:\.\d{1,2})?)/i,
    ) ?? question.match(/\$\s*([\d,]+(?:\.\d{1,2})?)\s*(?:a|per)\s*month/i);
  const balanceMatch = question.match(
    /balance[^\d$]{0,40}\$\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (!repaymentMatch || !balanceMatch) return null;

  const repayment = parseMoney(repaymentMatch[1]);
  const balance = parseMoney(balanceMatch[1]);
  if (repayment === null || balance === null) return null;

  return {
    monthlyLoanRepayments: Math.max(
      0,
      Math.round((current.monthlyLoanRepayments - repayment) * 100) / 100,
    ),
    loanBalances: Math.max(
      0,
      Math.round((current.loanBalances - balance) * 100) / 100,
    ),
  };
}

function sameInputs(left: ClientInput, right: ClientInput): boolean {
  return (
    left.applicantType === right.applicantType &&
    left.dependants === right.dependants &&
    left.netMonthlyIncome === right.netMonthlyIncome &&
    left.grossAnnualIncome === right.grossAnnualIncome &&
    left.monthlyRentalIncome === right.monthlyRentalIncome &&
    left.declaredMonthlyExpenses === right.declaredMonthlyExpenses &&
    left.monthlyLoanRepayments === right.monthlyLoanRepayments &&
    left.loanBalances === right.loanBalances &&
    left.creditCardLimits === right.creditCardLimits &&
    left.loanTermYears === right.loanTermYears
  );
}

function changeSummary(
  before: LenderResult[],
  after: LenderResult[],
): string {
  return after
    .map((row, index) => {
      const previous = before[index]?.maxBorrowing ?? 0;
      const delta = row.maxBorrowing - previous;
      const change =
        delta === 0
          ? 'unchanged'
          : `${delta > 0 ? 'up' : 'down'} $${Math.abs(delta).toLocaleString('en-AU')}`;
      return `${row.lender}: $${row.maxBorrowing.toLocaleString('en-AU')} (${row.limitApplied}), ${change} from $${previous.toLocaleString('en-AU')}`;
    })
    .join('\n');
}

function replyIncludesAmount(reply: string, amount: number): boolean {
  const formatted = amount.toLocaleString('en-AU');
  const compact = reply.replace(/,/g, '');
  return reply.includes(formatted) || compact.includes(String(amount));
}

function omitsUpdatedFigures(
  reply: string,
  before: LenderResult[],
  after: LenderResult[],
): boolean {
  const changed = after
    .map((row, index) => ({
      previous: before[index]?.maxBorrowing ?? 0,
      next: row.maxBorrowing,
    }))
    .filter((row) => row.previous !== row.next);
  if (changed.length === 0) return false;

  const quotedStale = changed.some(
    (row) =>
      replyIncludesAmount(reply, row.previous) &&
      !replyIncludesAmount(reply, row.next),
  );
  const quotedUpdated = changed.some((row) =>
    replyIncludesAmount(reply, row.next),
  );
  return quotedStale || !quotedUpdated;
}

function misstatesChange(
  reply: string,
  before: LenderResult[],
  after: LenderResult[],
): boolean {
  const increased = after.some(
    (row, index) => row.maxBorrowing > (before[index]?.maxBorrowing ?? 0),
  );
  const decreased = after.some(
    (row, index) => row.maxBorrowing < (before[index]?.maxBorrowing ?? 0),
  );
  const saysLower =
    /(lowers|decreases|reduces)\s+(the\s+)?(borrowing|limit|borrowing power)/i.test(
      reply,
    ) || /borrowing power.{0,40}(lower|decreas|reduc)/i.test(reply);
  const saysRaise =
    /(increases|raises)\s+(the\s+)?(borrowing|limit|borrowing power)/i.test(
      reply,
    ) || /borrowing power.{0,40}(increas|rais)/i.test(reply);
  return (saysLower && increased && !decreased) || (saysRaise && decreased && !increased);
}

function confusesLimits(text: string): boolean {
  return (
    /servicing[^\n.]{0,80}(gross annual|max dti|\bdti\b)/i.test(text) ||
    /\bdti\b[^\n.]{0,80}(surplus|servicing)/i.test(text)
  );
}

function questionNeedsCalculator(question: string): boolean {
  return /(borrow|lend|limit|dti|servicing|what if|highest|repay|card|loan)/i.test(
    question,
  );
}

function isPayoffQuestion(question: string): boolean {
  return /(paid off|pay off|payoff)/i.test(question);
}

function asksForPayoffAmounts(reply: string): boolean {
  return (
    /(repayment|monthly payment).{0,40}(balance|outstanding)/i.test(reply) ||
    /(balance|outstanding).{0,40}(repayment|monthly payment)/i.test(reply) ||
    (/need/i.test(reply) &&
      /repayment/i.test(reply) &&
      /balance/i.test(reply))
  );
}

function assumedHigherLender(question: string): string | null {
  const match = question.match(/lender\s*([abc])/i);
  if (!match) return null;
  if (!/(more|highest|higher|most)/i.test(question)) return null;
  return `Lender ${match[1].toUpperCase()}`;
}

function highestLenders(results: LenderResult[]): string[] {
  if (results.length === 0 || results.every((row) => row.maxBorrowing === 0)) {
    return [];
  }
  const highest = Math.max(...results.map((row) => row.maxBorrowing));
  return results
    .filter((row) => row.maxBorrowing === highest)
    .map((row) => row.lender);
}

function correctsFalseRanking(
  reply: string,
  assumed: string,
  highest: string[],
): boolean {
  const namesHighest = highest.every((name) =>
    reply.toLowerCase().includes(name.toLowerCase()),
  );
  const deniesAssumption =
    new RegExp(
      `${assumed}[^.\\n]{0,50}(is not|isn't|not the highest|cannot borrow more|can't borrow more)`,
      'i',
    ).test(reply) || /not the highest/i.test(reply);
  return namesHighest && deniesAssumption;
}

function rankingCorrection(
  question: string,
  reply: string,
  toolResults: ChatToolResult[],
): { instruction: string; fallback: string } | null {
  const assumed = assumedHigherLender(question);
  const latest = toolResults[toolResults.length - 1];
  if (!assumed || !latest) return null;

  const highest = highestLenders(latest.results);
  if (highest.length === 0 || highest.includes(assumed)) return null;
  if (correctsFalseRanking(reply, assumed, highest)) return null;

  const ranking = latest.results
    .map(
      (row) =>
        `${row.lender}: $${row.maxBorrowing.toLocaleString('en-AU')} (${row.limitApplied})`,
    )
    .join('\n');
  const highestText = highest.join(' and ');
  return {
    instruction: `The latest calculator results show ${highestText} highest. The question assumed ${assumed} was highest. Correct that assumption in the first sentence, name ${highestText}, and use only the calculator results.`,
    fallback: `${assumed} is not the highest for this scenario. ${highestText} ${
      highest.length === 1 ? 'offers' : 'offer'
    } the highest borrowing amount.\n${ranking}`,
  };
}
