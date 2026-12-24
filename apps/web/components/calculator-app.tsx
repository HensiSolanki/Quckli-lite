'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  calculateBorrowing,
  createScenario,
  getApiUrl,
  getScenario,
  listScenarios,
  updateScenario,
} from '@/lib/api';
import {
  DEFAULT_FORM,
  errorsFromApiMessages,
  formMatchesInputs,
  formsEqual,
  fromClientInput,
  nameErrorFromApiMessages,
  toClientInput,
  validateField,
  validateForm,
  validateScenarioName,
} from '@/lib/form';
import type {
  ClientInput,
  FieldErrors,
  FormField,
  FormValues,
  LenderResult,
  Scenario,
} from '@/lib/types';
import { ChatPanel } from './chat-panel';
import { ClientForm } from './client-form';
import { LenderResults, type ResultsStatus } from './lender-results';
import { ScenarioList, type ScenarioListStatus } from './scenario-list';

const ALL_TOUCHED: Partial<Record<FormField, boolean>> = {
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
};

export function CalculatorApp() {
  const apiReady = useMemo(() => Boolean(getApiUrl()), []);
  const [values, setValues] = useState<FormValues>(DEFAULT_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [scenarioName, setScenarioName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [status, setStatus] = useState<ResultsStatus>(apiReady ? 'empty' : 'error');
  const [results, setResults] = useState<LenderResult[] | null>(null);
  const [calculatedInputs, setCalculatedInputs] = useState<ClientInput | null>(
    null,
  );
  const [chatKey, setChatKey] = useState(0);
  const [error, setError] = useState<string | null>(
    apiReady
      ? null
      : 'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
  );
  const [listStatus, setListStatus] = useState<ScenarioListStatus>(
    apiReady ? 'loading' : 'error',
  );
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [listError, setListError] = useState<string | null>(
    apiReady
      ? null
      : 'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
  );
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);

  const loading = status === 'loading';
  const busy = loading || saving || opening;
  const resultsStale = Boolean(
    calculatedInputs &&
      status === 'ready' &&
      !formMatchesInputs(values, calculatedInputs),
  );
  const baselineForm = activeScenario
    ? fromClientInput(activeScenario.inputs)
    : DEFAULT_FORM;
  const baselineName = activeScenario?.name ?? '';
  const unsaved =
    !formsEqual(values, baselineForm) ||
    scenarioName.trim() !== baselineName ||
    (!activeScenario && results !== null);

  useEffect(() => {
    void refreshList();
    // Load once on mount. refreshList reads the current API URL itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsaved]);

  async function refreshList() {
    if (!apiReady) {
      setListStatus('error');
      return;
    }
    setListStatus('loading');
    setListError(null);
    try {
      setScenarios(await listScenarios());
      setListStatus('ready');
    } catch (caught) {
      setListStatus('error');
      setListError(
        caught instanceof Error
          ? caught.message
          : 'Could not load saved scenarios.',
      );
    }
  }

  function confirmDiscard(): boolean {
    if (!unsaved) return true;
    return window.confirm('You have unsaved changes. Discard them?');
  }

  function applyScenario(scenario: Scenario) {
    setActiveScenario(scenario);
    setValues(fromClientInput(scenario.inputs));
    setScenarioName(scenario.name);
    setResults(scenario.results);
    setCalculatedInputs(scenario.inputs);
    setChatKey((current) => current + 1);
    setStatus('ready');
    setErrors({});
    setTouched({});
    setNameError(undefined);
    setError(null);
  }

  function resetToNew() {
    if (!confirmDiscard()) return;
    setActiveScenario(null);
    setValues(DEFAULT_FORM);
    setScenarioName('');
    setResults(null);
    setCalculatedInputs(null);
    setChatKey((current) => current + 1);
    setStatus('empty');
    setErrors({});
    setTouched({});
    setNameError(undefined);
    setError(null);
  }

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

  function validateForSubmit(): boolean {
    const nextErrors = validateForm(values);
    setErrors(nextErrors);
    setTouched(ALL_TOUCHED);
    return Object.keys(nextErrors).length === 0;
  }

  function applyApiFieldErrors(caught: ApiError): boolean {
    if (caught.status !== 400) return false;
    const fieldErrors = errorsFromApiMessages(caught.fieldMessages);
    const nextNameError = nameErrorFromApiMessages(caught.fieldMessages);
    if (Object.keys(fieldErrors).length === 0 && !nextNameError) return false;
    if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
    if (nextNameError) setNameError(nextNameError);
    return true;
  }

  async function submit() {
    if (!validateForSubmit()) return;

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
      const inputs = toClientInput(values);
      const response = await calculateBorrowing(inputs);
      setResults(response.results);
      setCalculatedInputs(inputs);
      setChatKey((current) => current + 1);
      setStatus('ready');
    } catch (caught) {
      if (caught instanceof ApiError && applyApiFieldErrors(caught)) {
        setStatus(results ? 'ready' : 'empty');
        setError(null);
        return;
      }
      if (!results) setStatus('error');
      else setStatus('ready');
      setError(
        caught instanceof Error
          ? caught.message
          : 'The calculator could not complete this request.',
      );
    }
  }

  async function save(asNew: boolean) {
    if (!validateForSubmit()) return;
    const nextNameError = validateScenarioName(scenarioName);
    setNameError(nextNameError);
    if (nextNameError) return;

    if (!apiReady) {
      setStatus('error');
      setError(
        'The calculator is not configured. Set NEXT_PUBLIC_API_URL and reload.',
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const inputs = toClientInput(values);
      const name = scenarioName.trim();
      const saved =
        activeScenario && !asNew
          ? await updateScenario(activeScenario.id, { name, inputs })
          : await createScenario(name, inputs);
      applyScenario(saved);
      await refreshList();
    } catch (caught) {
      if (caught instanceof ApiError && applyApiFieldErrors(caught)) {
        return;
      }
      if (!results) setStatus('error');
      setError(
        caught instanceof Error ? caught.message : 'Could not save this scenario.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function openScenario(id: string) {
    if (id === activeScenario?.id && !unsaved) return;
    if (!confirmDiscard()) return;

    setOpening(true);
    setError(null);
    try {
      const scenario = await getScenario(id);
      applyScenario(scenario);
    } catch (caught) {
      if (!results) setStatus('error');
      setError(
        caught instanceof Error ? caught.message : 'Could not reopen that scenario.',
      );
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-10">
      <ScenarioList
        status={listStatus}
        scenarios={scenarios}
        error={listError}
        activeId={activeScenario?.id ?? null}
        disabled={busy}
        onOpen={openScenario}
        onRetry={() => void refreshList()}
        onNew={resetToNew}
      />
      <div className="flex flex-col gap-6">
        {opening ? (
          <p className="text-sm text-slate-600" aria-live="polite">
            Reopening scenario…
          </p>
        ) : null}
        {error && status !== 'error' ? (
          <p
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <ClientForm
          values={values}
          errors={errors}
          disabled={busy}
          calculating={loading}
          scenarioName={scenarioName}
          nameError={nameError}
          unsaved={unsaved}
          saving={saving}
          editingExisting={Boolean(activeScenario)}
          onChange={updateField}
          onNameChange={(value) => {
            setScenarioName(value);
            if (nameError) setNameError(validateScenarioName(value));
          }}
          onNameBlur={() => setNameError(validateScenarioName(scenarioName))}
          onBlur={blurField}
          onSubmit={submit}
          onSave={() => void save(false)}
          onSaveAsNew={() => void save(true)}
        />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
          <LenderResults
            status={status}
            results={results}
            error={error}
            stale={resultsStale}
            onRetry={apiReady ? submit : undefined}
          />
          <ChatPanel
            key={chatKey}
            inputs={calculatedInputs}
            results={results}
            enabled={status === 'ready' && Boolean(calculatedInputs)}
            stale={resultsStale}
            disabled={busy}
          />
        </div>
      </div>
    </div>
  );
}
