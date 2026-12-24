import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { CalculateDto } from '../calculator/calculate.dto';
import type { ClientInput } from '../calculator/calculator';
import { CalculateOverridesDto } from './chat.dto';

const INPUT_FIELDS: (keyof ClientInput)[] = [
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

function flattenErrors(errors: ValidationError[]): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    if (error.constraints) {
      messages.push(...Object.values(error.constraints));
    }
    if (error.children?.length) {
      messages.push(...flattenErrors(error.children));
    }
  }
  return messages;
}

export async function parseOverrides(
  raw: unknown,
): Promise<{ overrides: Partial<ClientInput> } | { error: string }> {
  if (raw === undefined || raw === null) {
    return { overrides: {} };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'Tool overrides must be an object of calculator inputs.' };
  }

  const dto = plainToInstance(CalculateOverridesDto, raw);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: true,
  });
  if (errors.length > 0) {
    return { error: flattenErrors(errors).join(' ') };
  }

  const overrides: Partial<ClientInput> = {};
  for (const field of INPUT_FIELDS) {
    const value = dto[field];
    if (value !== undefined) {
      (overrides as Record<string, unknown>)[field] = value;
    }
  }
  return { overrides };
}

export function mergeInputs(
  current: ClientInput,
  overrides: Partial<ClientInput>,
): ClientInput {
  return { ...current, ...overrides };
}

export async function validateMergedInput(
  input: ClientInput,
): Promise<string | null> {
  const dto = plainToInstance(CalculateDto, input);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: true,
  });
  if (errors.length === 0) return null;
  return flattenErrors(errors).join(' ');
}
