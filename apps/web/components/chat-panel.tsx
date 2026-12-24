'use client';

import { useState } from 'react';
import { ApiError, sendChat } from '@/lib/api';
import { chatSuggestions } from '@/lib/chat-suggestions';
import { formatAud, formatLimitApplied } from '@/lib/format';
import type {
  ChatMessage,
  ChatToolResult,
  ClientInput,
  LenderResult,
} from '@/lib/types';

interface ChatTurn extends ChatMessage {
  toolResults?: ChatToolResult[];
}

function plainReply(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\|?[\s:-]+\|[\s|:-]*$/gm, '')
    .replace(/\|/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface ChatPanelProps {
  inputs: ClientInput | null;
  results: LenderResult[] | null;
  enabled: boolean;
  stale?: boolean;
  disabled?: boolean;
}

export function ChatPanel({
  inputs,
  results,
  enabled,
  stale = false,
  disabled,
}: ChatPanelProps) {
  const suggestions = chatSuggestions(results, inputs);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = Boolean(disabled) || pending;

  async function ask(question: string) {
    const content = question.trim();
    if (!content || !inputs || !enabled || stale || busy) return;

    const history: ChatMessage[] = [
      ...turns.map((turn) => ({ role: turn.role, content: turn.content })),
      { role: 'user', content },
    ];

    setDraft('');
    setError(null);
    setPending(true);
    setTurns((current) => [...current, { role: 'user', content }]);

    try {
      const response = await sendChat(inputs, history);
      setTurns((current) => [
        ...current,
        {
          role: 'assistant',
          content: response.reply,
          toolResults: response.toolResults,
        },
      ]);
    } catch (caught) {
      setTurns((current) => current.slice(0, -1));
      setDraft(content);
      setError(
        caught instanceof ApiError || caught instanceof Error
          ? caught.message
          : 'The assistant could not answer. The calculator still works.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="chat-heading"
      className="flex h-full min-h-[28rem] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div>
        <h2 id="chat-heading" className="text-lg font-semibold text-slate-900">
          Ask about this scenario
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Questions use the calculator. Numbers come from the tool, not the
          model.
        </p>
      </div>

      {!enabled ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
          <p className="font-medium text-slate-800">Compare lenders first</p>
          <p className="mt-2 text-sm text-slate-600">
            Calculate a scenario, then ask about the results in plain English.
          </p>
        </div>
      ) : stale ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-8 text-center">
          <p className="font-medium text-amber-950">Results are out of date</p>
          <p className="mt-2 text-sm text-amber-900">
            Compare lenders again to ask about the updated details.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto">
            {turns.length === 0 ? (
              <div className="flex flex-col gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={busy}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm text-slate-700 hover:border-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:text-slate-400"
                    onClick={() => void ask(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : (
              turns.map((turn, index) => (
                <article
                  key={`${turn.role}-${index}`}
                  className={[
                    'rounded-xl px-3 py-2 text-sm',
                    turn.role === 'user'
                      ? 'ml-6 bg-teal-800 text-white'
                      : 'mr-6 bg-slate-50 text-slate-800',
                  ].join(' ')}
                >
                  <p className="whitespace-pre-wrap">{plainReply(turn.content)}</p>
                  {turn.toolResults && turn.toolResults.length > 0 ? (
                    <div className="mt-3 grid gap-2">
                      {turn.toolResults.map((tool, toolIndex) => (
                        <div
                          key={`${tool.name}-${toolIndex}`}
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-800"
                        >
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Calculator results
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            Cards {formatAud(tool.inputs.creditCardLimits)} · loan
                            repayments {formatAud(tool.inputs.monthlyLoanRepayments)} ·
                            balances {formatAud(tool.inputs.loanBalances)}
                          </p>
                          <ul className="mt-2 grid gap-1">
                            {tool.results.map((row) => (
                              <li key={row.lender}>
                                {row.lender}: {formatAud(row.maxBorrowing)} (
                                {formatLimitApplied(row.limitApplied, row.surplus)})
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))
            )}
            {pending ? (
              <p className="text-sm text-slate-600" aria-live="polite">
                Asking the assistant…
              </p>
            ) : null}
          </div>

          {error ? (
            <p className="mt-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : null}

          <form
            className="mt-4 flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <label htmlFor="chat-question" className="sr-only">
              Ask a question about this scenario
            </label>
            <textarea
              id="chat-question"
              rows={3}
              maxLength={4000}
              value={draft}
              disabled={busy}
              placeholder="Ask about these results…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 disabled:bg-slate-50"
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              type="submit"
              disabled={busy || draft.trim() === ''}
              className="self-end rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {pending ? 'Sending…' : 'Send'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
