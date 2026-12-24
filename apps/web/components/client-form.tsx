'use client';

import type { FieldErrors, FormField, FormValues } from '@/lib/types';

interface ClientFormProps {
  values: FormValues;
  errors: FieldErrors;
  disabled: boolean;
  calculating: boolean;
  scenarioName: string;
  nameError?: string;
  unsaved: boolean;
  saving: boolean;
  editingExisting: boolean;
  onChange: (field: FormField, value: string) => void;
  onNameChange: (value: string) => void;
  onNameBlur: () => void;
  onBlur: (field: FormField) => void;
  onSubmit: () => void;
  onSave: () => void;
  onSaveAsNew?: () => void;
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
  calculating,
  scenarioName,
  nameError,
  unsaved,
  saving,
  editingExisting,
  onChange,
  onNameChange,
  onNameBlur,
  onBlur,
  onSubmit,
  onSave,
  onSaveAsNew,
}: ClientFormProps) {
  const busy = disabled || saving;

  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Client details</h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter the household once. Amounts are in Australian dollars.
          </p>
        </div>
        {unsaved ? (
          <p
            className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950"
            role="status"
          >
            Unsaved changes
          </p>
        ) : (
          <p className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {editingExisting ? 'Saved' : 'Not saved'}
          </p>
        )}
      </div>

      <div className="mb-4">
        <label htmlFor="scenarioName" className="text-sm font-medium text-slate-800">
          Scenario name
        </label>
        <input
          id="scenarioName"
          className={fieldClass(Boolean(nameError))}
          value={scenarioName}
          disabled={busy}
          maxLength={120}
          placeholder="e.g. Chen refinance"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? 'scenarioName-error' : undefined}
          onChange={(event) => onNameChange(event.target.value)}
          onBlur={onNameBlur}
        />
        <FieldError id="scenarioName-error" message={nameError} />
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
                  disabled={busy}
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
            disabled={busy}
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
            disabled={busy}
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
              disabled={busy}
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

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {calculating ? 'Calculating…' : 'Compare lenders'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onSave}
          className="flex h-12 w-full items-center justify-center rounded-xl border border-teal-800 px-4 text-sm font-semibold text-teal-900 shadow-sm transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400"
        >
          {saving ? 'Saving…' : editingExisting ? 'Save changes' : 'Save scenario'}
        </button>
      </div>
      {editingExisting && onSaveAsNew ? (
        <button
          type="button"
          disabled={busy}
          onClick={onSaveAsNew}
          className="mt-3 text-sm font-medium text-teal-800 underline-offset-2 hover:underline disabled:text-slate-400"
        >
          Save as a new scenario
        </button>
      ) : null}
    </form>
  );
}
