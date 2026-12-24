import type { LenderRules } from '../calculator/calculator';
import type { Lender } from '../generated/prisma/client';

export interface LenderResponse {
  id: string;
  name: string;
  interestRate: number;
  assessmentBuffer: number;
  rentalShare: number;
  cardCommitment: number;
  minExpensesSingle: number;
  minExpensesCouple: number;
  extraPerDependant: number;
  maxDti: number;
}

export function toLenderRules(lender: Lender): LenderRules {
  return {
    name: lender.name,
    interestRate: lender.interestRate.toNumber(),
    assessmentBuffer: lender.assessmentBuffer.toNumber(),
    rentalShare: lender.rentalShare.toNumber(),
    cardCommitment: lender.cardCommitment.toNumber(),
    minExpensesSingle: lender.minExpensesSingle.toNumber(),
    minExpensesCouple: lender.minExpensesCouple.toNumber(),
    extraPerDependant: lender.extraPerDependant.toNumber(),
    maxDti: lender.maxDti.toNumber(),
  };
}

export function toLenderResponse(lender: Lender): LenderResponse {
  return {
    id: lender.id,
    ...toLenderRules(lender),
  };
}
