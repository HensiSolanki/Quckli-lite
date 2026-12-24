'use client';

import { useId, useState } from 'react';
import { formatAud, formatLimitApplied } from '@/lib/format';
import type { LenderResult } from '@/lib/types';

interface LenderCardProps {
  result: LenderResult;
  highlighted: boolean;
  tied: boolean;
}

export function LenderCard({ result, highlighted, tied }: LenderCardProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const badge = highlighted ? (tied ? 'Tied highest' : 'Highest') : null;

  return (
    <article
      className={[
        'flex flex-col rounded-2xl border bg-white p-4 shadow-sm sm:p-5',
        highlighted
          ? 'border-teal-700 ring-2 ring-teal-700/20'
          : 'border-slate-200',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">{result.lender}</h3>
        {badge ? (
          <span className="rounded-full bg-teal-800 px-2.5 py-1 text-xs font-semibold text-white">
            {badge}
          </span>
        ) : null}
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
        Max borrowing
      </p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
        {formatAud(result.maxBorrowing)}
      </p>

      <dl className="mt-4 grid gap-3 text-sm">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <dt className="text-slate-600">Monthly repayment</dt>
          <dd className="font-medium text-slate-900">
            {formatAud(result.monthlyRepayment, 2)}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <dt className="text-slate-600">Limit applied</dt>
          <dd className="font-medium text-slate-900">
            {formatLimitApplied(result.limitApplied, result.surplus)}
          </dd>
        </div>
      </dl>

      <button
        type="button"
        className="mt-4 self-start text-sm font-medium text-teal-800 underline-offset-2 hover:underline"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? 'Hide breakdown' : 'Show breakdown'}
      </button>

      {open ? (
        <dl
          id={panelId}
          className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 text-sm"
        >
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-600">Expenses used</dt>
            <dd className="font-medium text-slate-900">
              {formatAud(result.expensesUsed, 2)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-600">Monthly surplus</dt>
            <dd className="font-medium text-slate-900">
              {formatAud(result.surplus, 2)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-600">Servicing limit</dt>
            <dd className="font-medium text-slate-900">
              {formatAud(result.servicingLimit, 2)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-600">DTI limit</dt>
            <dd className="font-medium text-slate-900">
              {formatAud(result.dtiLimit, 2)}
            </dd>
          </div>
        </dl>
      ) : null}
    </article>
  );
}
