import { toClientInput, toScenarioResponse } from './scenario.mapper';
import type { Scenario } from '../generated/prisma/client';

const inputs = {
  applicantType: 'single' as const,
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130000,
  monthlyRentalIncome: 0,
  declaredMonthlyExpenses: 2200,
  monthlyLoanRepayments: 0,
  loanBalances: 0,
  creditCardLimits: 10000,
  loanTermYears: 30,
};

describe('scenario mapper', () => {
  it('copies calculator fields and drops anything else on the DTO', () => {
    const dto = { ...inputs, extra: 'ignore-me' };
    expect(toClientInput(dto)).toEqual(inputs);
  });

  it('maps a stored row to ISO timestamps and typed JSON', () => {
    const createdAt = new Date('2026-12-24T08:00:00.000Z');
    const updatedAt = new Date('2026-12-24T09:00:00.000Z');
    const row = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Case 1',
      inputs,
      results: [{ lender: 'Lender A', maxBorrowing: 579000 }],
      createdAt,
      updatedAt,
    } as unknown as Scenario;

    expect(toScenarioResponse(row)).toEqual({
      id: row.id,
      name: 'Case 1',
      inputs,
      results: [{ lender: 'Lender A', maxBorrowing: 579000 }],
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    });
  });
});
