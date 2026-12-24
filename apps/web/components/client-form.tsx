'use client';

import type { FieldErrors, FormField, FormValues } from '@/lib/types';

interface ClientFormProps {
  values: FormValues;
  errors: FieldErrors;
  disabled: boolean;
  onChange: (field: FormField, value: string) => void;
  onBlur: (field: FormField) => void;
  onSubmit: () => void;
}

interface MoneyField {
  field: Exclude<FormField, 'applicantType' | 'dependants' | 'loanTermYears'>;
  label: string;
  unit: string;
  hint?: string;
}

const MONEY_FIELDS: MoneyField[] = [
  {
    field: 'netMonthlyIncome',
    label: 'Net monthly income',
    unit: '$ / month',
    hint: 'After tax, all applicants',
  },
  {
    field: 'grossAnnualIncome',
    label: 'Gross annual income',
    unit: '$ / year',
    hint: 'Before tax, all applicants',
  },
  {
    field: 'monthlyRentalIncome',
    label: 'Rental income',
    unit: '$ / month',
    hint: 'Investment properties',
  },
  {
    field: 'declaredMonthlyExpenses',
    label: 'Declared living expenses',
    unit: '$ / month',
  },
  {
    field: 'monthlyLoanRepayments',
    label: 'Existing loan repayments',
    unit: '$ / month',
    hint: 'Car, personal, other home loans',
  },
  {
    field: 'loanBalances',
    label: 'Existing loan balances',
    unit: '$ total',
  },
  {
    field: 'creditCardLimits',
    label: 'Total credit card limits',
    unit: '$ total',
  },
];

function fieldClass(hasError: boolean): string {
  return [
    'mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none transition',
    'focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20',
    hasError ? 'border-rose-500' : 'border-slate-200',
  ].join(' ');
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm text-rose-700" role="alert">
      {message}
    </p>
  );
}

export function ClientForm({
  values,
  errors,
  disabled,
  onChange,
  onBlur,
  onSubmit,
}: ClientFormProps) {
  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-900">Client details</h2>
        <p className="mt-1 text-sm text-slate-600">
          Enter the household once. Amounts are in Australian dollars.
        </p>
      </div>

      <fieldset className="mb-4">
        <legend className="text-sm font-medium text-slate-800">Applicant type</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(['single', 'couple'] as const).map((option) => {
            const selected = values.applicantType === option;
            return (
              <label
                key={option}
                className={[
                  'flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-medium capitalize',
                  selected
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700',
                ].join(' ')}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="applicantType"
                  value={option}
                  checked={selected}
                  disabled={disabled}
                  onChange={() => onChange('applicantType', option)}
                  onBlur={() => onBlur('applicantType')}
                />
                {option}
              </label>
            );
          })}
        </div>
        <FieldError id="applicantType-error" message={errors.applicantType} />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dependants" className="text-sm font-medium text-slate-800">
            Number of dependants
          </label>
          <input
            id="dependants"
            className={fieldClass(Boolean(errors.dependants))}
            inputMode="numeric"
            value={values.dependants}
            disabled={disabled}
            aria-invalid={Boolean(errors.dependants)}
            aria-describedby={errors.dependants ? 'dependants-error' : undefined}
            onChange={(event) => onChange('dependants', event.target.value)}
            onBlur={() => onBlur('dependants')}
          />
          <FieldError id="dependants-error" message={errors.dependants} />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="loanTermYears" className="text-sm font-medium text-slate-800">
              Loan term
            </label>
            <span className="text-xs text-slate-500">years</span>
          </div>
          <input
            id="loanTermYears"
            className={fieldClass(Boolean(errors.loanTermYears))}
            inputMode="numeric"
            value={values.loanTermYears}
            disabled={disabled}
            aria-invalid={Boolean(errors.loanTermYears)}
            aria-describedby={
              errors.loanTermYears ? 'loanTermYears-error' : 'loanTermYears-hint'
            }
            onChange={(event) => onChange('loanTermYears', event.target.value)}
            onBlur={() => onBlur('loanTermYears')}
          />
          <p id="loanTermYears-hint" className="mt-1 text-xs text-slate-500">
            Default 30 years
          </p>
          <FieldError id="loanTermYears-error" message={errors.loanTermYears} />
        </div>

        {MONEY_FIELDS.map((item) => (
          <div key={item.field} className="sm:col-span-1">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={item.field} className="text-sm font-medium text-slate-800">
                {item.label}
              </label>
              <span className="shrink-0 text-xs text-slate-500">{item.unit}</span>
            </div>
            {item.hint ? (
              <p className="text-xs text-slate-500">{item.hint}</p>
            ) : null}
            <input
              id={item.field}
              className={fieldClass(Boolean(errors[item.field]))}
              inputMode="decimal"
              value={values[item.field]}
              disabled={disabled}
              aria-invalid={Boolean(errors[item.field])}
              aria-describedby={
                errors[item.field] ? `${item.field}-error` : undefined
              }
              onChange={(event) => onChange(item.field, event.target.value)}
              onBlur={() => onBlur(item.field)}
            />
            <FieldError id={`${item.field}-error`} message={errors[item.field]} />
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={disabled}
        className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {disabled ? 'Calculating…' : 'Compare lenders'}
      </button>
    </form>
  );
}
