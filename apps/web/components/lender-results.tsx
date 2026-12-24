'use client';

import { highlightLenders } from '@/lib/highlight';
import type { LenderResult } from '@/lib/types';
import { LenderCard } from './lender-card';

export type ResultsStatus = 'empty' | 'loading' | 'error' | 'ready';

interface LenderResultsProps {
  status: ResultsStatus;
  results: LenderResult[] | null;
  error: string | null;
  stale?: boolean;
  onRetry?: () => void;
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="h-4 w-24 rounded bg-slate-200" />
      <div className="mt-6 h-3 w-20 rounded bg-slate-200" />
      <div className="mt-2 h-8 w-36 rounded bg-slate-200" />
      <div className="mt-6 h-3 w-full rounded bg-slate-100" />
      <div className="mt-3 h-3 w-full rounded bg-slate-100" />
    </div>
  );
}

export function LenderResults({
  status,
  results,
  error,
  stale = false,
  onRetry,
}: LenderResultsProps) {
  const highlight = results ? highlightLenders(results) : null;

  return (
    <section aria-labelledby="results-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="results-heading" className="text-lg font-semibold text-slate-900">
          Lender comparison
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Maximum borrowing, monthly repayment, and which limit applied.
        </p>
      </div>

      {status === 'empty' ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <p className="font-medium text-slate-800">No results yet</p>
          <p className="mt-2 text-sm text-slate-600">
            Enter the client details and compare lenders to see borrowing power.
          </p>
        </div>
      ) : null}

      {status === 'loading' ? (
        <div className="grid gap-4" aria-live="polite" aria-busy="true">
          <p className="text-sm text-slate-600">Calculating borrowing power…</p>
          <div className="grid gap-4 md:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : null}

      {status === 'error' ? (
        <div
          className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-6"
          role="alert"
        >
          <p className="font-medium text-rose-900">Could not calculate</p>
          <p className="mt-2 text-sm text-rose-800">
            {error ?? 'Something went wrong. Try again.'}
          </p>
          {onRetry ? (
            <button
              type="button"
              className="mt-4 rounded-xl bg-rose-800 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-900"
              onClick={onRetry}
            >
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      {status === 'ready' && results && results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
          <p className="font-medium text-slate-800">No lenders returned</p>
          <p className="mt-2 text-sm text-slate-600">
            The calculator did not send any lender results. Try again in a moment.
          </p>
        </div>
      ) : null}

      {status === 'ready' && results && results.length > 0 && highlight ? (
        <div className="flex flex-col gap-4">
          {stale ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
              These results are for the last calculated details. Compare lenders
              again to update them.
            </p>
          ) : null}
          {highlight.allZero ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
              None of these lenders can offer borrowing on these numbers, so no
              lender is highlighted.
            </p>
          ) : highlight.tied ? (
            <p className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-950">
              {highlight.highestLenders.join(' and ')} are tied for the highest
              borrowing amount.
            </p>
          ) : (
            <p className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-950">
              {highlight.highestLenders[0]} offers the highest borrowing amount.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {results.map((result) => (
              <LenderCard
                key={result.lender}
                result={result}
                highlighted={highlight.highestLenders.includes(result.lender)}
                tied={highlight.tied}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
