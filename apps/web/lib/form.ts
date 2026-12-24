import type {
  ClientInput,
  FieldErrors,
  FormField,
  FormValues,
} from './types';

export const DEFAULT_FORM: FormValues = {
  applicantType: 'single',
  dependants: '0',
  netMonthlyIncome: '0',
  grossAnnualIncome: '0',
  monthlyRentalIncome: '0',
  declaredMonthlyExpenses: '0',
  monthlyLoanRepayments: '0',
  loanBalances: '0',
  creditCardLimits: '0',
  loanTermYears: '30',
};

export const FORM_FIELDS: FormField[] = [
  'applicantType',
  'dependants',
  'netMonthlyIncome',
  'grossAnnualIncome',
  'monthlyRentalIncome',
  'declaredMonthlyExpenses',
  'monthlyLoanRepayments',
  'loanBalances',
  'creditCardLimits',
  'loanTermYears',
];

const MONEY_RULES: Record<
  Exclude<
    FormField,
    'applicantType' | 'dependants' | 'loanTermYears'
  >,
  { label: string; max: number }
> = {
  netMonthlyIncome: { label: 'Net monthly income', max: 1_000_000 },
  grossAnnualIncome: { label: 'Gross annual income', max: 20_000_000 },
  monthlyRentalIncome: { label: 'Rental income', max: 1_000_000 },
  declaredMonthlyExpenses: { label: 'Declared living expenses', max: 1_000_000 },
  monthlyLoanRepayments: { label: 'Existing loan repayments', max: 1_000_000 },
  loanBalances: { label: 'Existing loan balances', max: 100_000_000 },
  creditCardLimits: { label: 'Credit card limits', max: 5_000_000 },
};

function parseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function decimalPlaces(raw: string): number {
  const trimmed = raw.trim();
  const dot = trimmed.indexOf('.');
  return dot === -1 ? 0 : trimmed.length - dot - 1;
}

export function validateField(field: FormField, values: FormValues): string | undefined {
  if (field === 'applicantType') {
    if (values.applicantType !== 'single' && values.applicantType !== 'couple') {
      return 'Choose single or couple.';
    }
    return undefined;
  }

  if (field === 'dependants') {
    const value = parseNumber(values.dependants);
    if (value === null) return 'Enter the number of dependants.';
    if (!Number.isInteger(value)) return 'Dependants must be a whole number.';
    if (value < 0) return 'Dependants cannot be negative.';
    if (value > 20) return 'Dependants cannot exceed 20.';
    return undefined;
  }

  if (field === 'loanTermYears') {
    const value = parseNumber(values.loanTermYears);
    if (value === null) return 'Enter a loan term in years.';
    if (!Number.isInteger(value)) return 'Loan term must be a whole number of years.';
    if (value < 1 || value > 40) return 'Loan term must be between 1 and 40 years.';
    return undefined;
  }

  const rule = MONEY_RULES[field];
  const raw = values[field];
  const value = parseNumber(raw);
  if (value === null) return `Enter ${rule.label.toLowerCase()}.`;
  if (value < 0) return `${rule.label} cannot be negative.`;
  if (decimalPlaces(raw) > 2) return `${rule.label} can have at most 2 decimal places.`;
  if (value > rule.max) return `${rule.label} cannot exceed ${rule.max.toLocaleString('en-AU')}.`;
  return undefined;
}

export function validateForm(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of FORM_FIELDS) {
    const message = validateField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}

export function toClientInput(values: FormValues): ClientInput {
  return {
    applicantType: values.applicantType,
    dependants: Number(values.dependants),
    netMonthlyIncome: Number(values.netMonthlyIncome),
    grossAnnualIncome: Number(values.grossAnnualIncome),
    monthlyRentalIncome: Number(values.monthlyRentalIncome),
    declaredMonthlyExpenses: Number(values.declaredMonthlyExpenses),
    monthlyLoanRepayments: Number(values.monthlyLoanRepayments),
    loanBalances: Number(values.loanBalances),
    creditCardLimits: Number(values.creditCardLimits),
    loanTermYears: Number(values.loanTermYears),
  };
}

export function fromClientInput(input: ClientInput): FormValues {
  return {
    applicantType: input.applicantType,
    dependants: String(input.dependants),
    netMonthlyIncome: String(input.netMonthlyIncome),
    grossAnnualIncome: String(input.grossAnnualIncome),
    monthlyRentalIncome: String(input.monthlyRentalIncome),
    declaredMonthlyExpenses: String(input.declaredMonthlyExpenses),
    monthlyLoanRepayments: String(input.monthlyLoanRepayments),
    loanBalances: String(input.loanBalances),
    creditCardLimits: String(input.creditCardLimits),
    loanTermYears: String(input.loanTermYears),
  };
}

export function formsEqual(left: FormValues, right: FormValues): boolean {
  return FORM_FIELDS.every((field) => left[field].trim() === right[field].trim());
}

/** Compare the form with the last calculated inputs, ignoring string formatting. */
export function formMatchesInputs(
  values: FormValues,
  inputs: ClientInput,
): boolean {
  if (Object.keys(validateForm(values)).length > 0) return false;
  const current = toClientInput(values);
  return (
    current.applicantType === inputs.applicantType &&
    current.dependants === inputs.dependants &&
    current.netMonthlyIncome === inputs.netMonthlyIncome &&
    current.grossAnnualIncome === inputs.grossAnnualIncome &&
    current.monthlyRentalIncome === inputs.monthlyRentalIncome &&
    current.declaredMonthlyExpenses === inputs.declaredMonthlyExpenses &&
    current.monthlyLoanRepayments === inputs.monthlyLoanRepayments &&
    current.loanBalances === inputs.loanBalances &&
    current.creditCardLimits === inputs.creditCardLimits &&
    current.loanTermYears === inputs.loanTermYears
  );
}

export function validateScenarioName(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter a scenario name.';
  if (trimmed.length > 120) return 'Scenario name cannot exceed 120 characters.';
  return undefined;
}

/** Map API validation messages that start with a field name back onto the form. */
export function errorsFromApiMessages(messages: string[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const message of messages) {
    const normalised = message.replace(/^inputs\./i, '');
    const field = FORM_FIELDS.find((name) =>
      normalised.toLowerCase().startsWith(name.toLowerCase()),
    );
    if (field && !errors[field]) {
      errors[field] = normalised;
    }
  }
  return errors;
}

export function nameErrorFromApiMessages(messages: string[]): string | undefined {
  return messages.find((message) => message.toLowerCase().startsWith('name '));
}
