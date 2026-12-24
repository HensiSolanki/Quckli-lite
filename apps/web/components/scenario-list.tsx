'use client';

import type { Scenario } from '@/lib/types';

export type ScenarioListStatus = 'loading' | 'error' | 'ready';

interface ScenarioListProps {
  status: ScenarioListStatus;
  scenarios: Scenario[];
  error: string | null;
  activeId: string | null;
  disabled: boolean;
  onOpen: (id: string) => void;
  onRetry: () => void;
  onNew: () => void;
}

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-AU', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function ScenarioList({
  status,
  scenarios,
  error,
  activeId,
  disabled,
  onOpen,
  onRetry,
  onNew,
}: ScenarioListProps) {
  return (
    <section
      aria-labelledby="scenarios-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="scenarios-heading" className="text-lg font-semibold text-slate-900">
            Saved scenarios
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Reopen a client, edit the details, and recalculate.
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          disabled={disabled}
          className="shrink-0 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          New
        </button>
      </div>

      {status === 'loading' ? (
        <div className="mt-4 grid gap-2" aria-live="polite" aria-busy="true">
          <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4" role="alert">
          <p className="text-sm text-rose-800">
            {error ?? 'Could not load saved scenarios.'}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-xl bg-rose-800 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-900"
          >
            Try again
          </button>
        </div>
      ) : null}

      {status === 'ready' && scenarios.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
          <p className="font-medium text-slate-800">No saved scenarios yet</p>
          <p className="mt-1 text-sm text-slate-600">
            Calculate a client, give the scenario a name, and save it.
          </p>
        </div>
      ) : null}

      {status === 'ready' && scenarios.length > 0 ? (
        <ul className="mt-4 grid gap-2">
          {scenarios.map((scenario) => {
            const active = scenario.id === activeId;
            return (
              <li key={scenario.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onOpen(scenario.id)}
                  className={[
                    'flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left transition',
                    active
                      ? 'border-teal-700 bg-teal-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50',
                    disabled ? 'cursor-not-allowed opacity-60' : '',
                  ].join(' ')}
                >
                  <span>
                    <span className="block text-sm font-medium text-slate-900">
                      {scenario.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Updated {formatUpdated(scenario.updatedAt)}
                    </span>
                  </span>
                  {active ? (
                    <span className="text-xs font-semibold text-teal-800">Open</span>
                  ) : (
                    <span className="text-xs font-medium text-slate-500">Reopen</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
