'use client';

import { useMemo, useState } from 'react';
import { ApiError, calculateBorrowing, getApiUrl } from '@/lib/api';
import {
  DEFAULT_FORM,
  errorsFromApiMessages,
  toClientInput,
  validateField,
  validateForm,
} from '@/lib/form';
import type { FieldErrors, FormField, FormValues, LenderResult } from '@/lib/types';
import { ClientForm } from './client-form';
import { LenderResults, type ResultsStatus } from './lender-results';

export function CalculatorApp() {
  const [values, setValues] = useState<FormValues>(DEFAULT_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [status, setStatus] = useState<ResultsStatus>(
    getApiUrl() ? 'empty' : 'error',
  );
  const [results, setResults] = useState<LenderResult[] | null>(null);
  const [error, setError] = useState<string | null>(
    getApiUrl()
      ? null
      : 'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
  );

  const loading = status === 'loading';
  const apiReady = useMemo(() => Boolean(getApiUrl()), []);

  function updateField(field: FormField, value: string) {
    setValues((current) => {
      const next = {
        ...current,
        [field]:
          field === 'applicantType'
            ? (value as FormValues['applicantType'])
            : value,
      };
      if (touched[field] || errors[field]) {
        setErrors((currentErrors) => ({
          ...currentErrors,
          [field]: validateField(field, next),
        }));
      }
      return next;
    });
  }

  function blurField(field: FormField) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({
      ...current,
      [field]: validateField(field, values),
    }));
  }

  async function submit() {
    const nextErrors = validateForm(values);
    setErrors(nextErrors);
    setTouched({
      applicantType: true,
      dependants: true,
      netMonthlyIncome: true,
      grossAnnualIncome: true,
      monthlyRentalIncome: true,
      declaredMonthlyExpenses: true,
      monthlyLoanRepayments: true,
      loanBalances: true,
      creditCardLimits: true,
      loanTermYears: true,
    });

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    if (!apiReady) {
      setStatus('error');
      setError(
        'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
      );
      return;
    }

    setStatus('loading');
    setError(null);

    try {
      const response = await calculateBorrowing(toClientInput(values));
      setResults(response.results);
      setStatus('ready');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 400) {
        const fieldErrors = errorsFromApiMessages(caught.fieldMessages);
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          setStatus(results ? 'ready' : 'empty');
          setError(null);
          return;
        }
      }
      setStatus('error');
      setError(
        caught instanceof Error
          ? caught.message
          : 'The calculator could not complete this request.',
      );
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:py-10">
      <ClientForm
        values={values}
        errors={errors}
        disabled={loading}
        onChange={updateField}
        onBlur={blurField}
        onSubmit={submit}
      />
      <LenderResults
        status={status}
        results={results}
        error={error}
        onRetry={apiReady ? submit : undefined}
      />
    </div>
  );
}
