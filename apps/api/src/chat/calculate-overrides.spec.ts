import 'reflect-metadata';
import {
  mergeInputs,
  parseOverrides,
  validateMergedInput,
} from './calculate-overrides';
import type { ClientInput } from '../calculator/calculator';

const current: ClientInput = {
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130000,
  monthlyRentalIncome: 0,
  declaredMonthlyExpenses: 2200,
  monthlyLoanRepayments: 650,
  loanBalances: 25000,
  creditCardLimits: 10000,
  loanTermYears: 30,
};

describe('calculate overrides', () => {
  it('accepts a valid partial override', async () => {
    await expect(parseOverrides({ creditCardLimits: 5000 })).resolves.toEqual({
      overrides: { creditCardLimits: 5000 },
    });
  });

  it('rejects an override that breaks the calculate rules', async () => {
    const parsed = await parseOverrides({ loanTermYears: 0, creditCardLimits: -1 });
    expect(parsed).toEqual(
      expect.objectContaining({
        error: expect.stringMatching(/loanTermYears|creditCardLimits/),
      }),
    );
  });

  it('merges overrides onto the current inputs', () => {
    expect(mergeInputs(current, { creditCardLimits: 5000 })).toEqual({
      ...current,
      creditCardLimits: 5000,
    });
  });

  it('rejects a merged payoff that would go negative', async () => {
    const merged = mergeInputs(current, { monthlyLoanRepayments: -10 });
    await expect(validateMergedInput(merged)).resolves.toMatch(
      /monthlyLoanRepayments cannot be negative/,
    );
  });
});
