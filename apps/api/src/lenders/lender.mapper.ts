import type { LenderRules } from '../calculator/calculator';
import type { Lender } from '../generated/prisma/client';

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
