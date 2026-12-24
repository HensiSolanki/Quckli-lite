import type { CalculateDto } from '../calculator/calculate.dto';
import type { ClientInput, LenderResult } from '../calculator/calculator';
import type { Scenario } from '../generated/prisma/client';

export interface ScenarioResponse {
  id: string;
  name: string;
  inputs: ClientInput;
  results: LenderResult[];
  createdAt: string;
  updatedAt: string;
}

export function toClientInput(dto: CalculateDto): ClientInput {
  return {
    applicantType: dto.applicantType,
    dependants: dto.dependants,
    netMonthlyIncome: dto.netMonthlyIncome,
    grossAnnualIncome: dto.grossAnnualIncome,
    monthlyRentalIncome: dto.monthlyRentalIncome,
    declaredMonthlyExpenses: dto.declaredMonthlyExpenses,
    monthlyLoanRepayments: dto.monthlyLoanRepayments,
    loanBalances: dto.loanBalances,
    creditCardLimits: dto.creditCardLimits,
    loanTermYears: dto.loanTermYears,
  };
}

export function storedInputs(value: Scenario['inputs']): ClientInput {
  return value as unknown as ClientInput;
}

export function toScenarioResponse(row: Scenario): ScenarioResponse {
  return {
    id: row.id,
    name: row.name,
    inputs: storedInputs(row.inputs),
    results: row.results as unknown as LenderResult[],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
