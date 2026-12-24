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
          this.logChat({
            tools: toolsUsed,
            latencyMs: Date.now() - started,
            promptTokens,
            completionTokens,
            totalTokens,
            outcome: 'ok',
          });
          return { reply, toolResults };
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
