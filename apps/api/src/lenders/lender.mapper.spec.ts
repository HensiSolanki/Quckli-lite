import { calculateForLender } from '../calculator/calculator';
import { Prisma, type Lender } from '../generated/prisma/client';
import { toLenderRules } from './lender.mapper';

const d = (value: string) => new Prisma.Decimal(value);

const lenderB: Lender = {
  id: 'b',
  name: 'Lender B',
  interestRate: d('5.89'),
  assessmentBuffer: d('3.00'),
  rentalShare: d('0.7500'),
  cardCommitment: d('0.0380'),
  minExpensesSingle: d('2700.00'),
  minExpensesCouple: d('4000.00'),
  extraPerDependant: d('1000.00'),
  maxDti: d('7.00'),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('toLenderRules', () => {
  it('converts every Decimal to a plain number', () => {
    expect(toLenderRules(lenderB)).toEqual({
      name: 'Lender B',
      interestRate: 5.89,
      assessmentBuffer: 3,
      rentalShare: 0.75,
      cardCommitment: 0.038,
      minExpensesSingle: 2700,
      minExpensesCouple: 4000,
      extraPerDependant: 1000,
      maxDti: 7,
    });
  });

  it('feeds the calculator the same result as the brief (case 2, Lender B)', () => {
    const result = calculateForLender(
      {
        applicantType: 'couple',
        dependants: 2,
        netMonthlyIncome: 12800,
        grossAnnualIncome: 160000,
        monthlyRentalIncome: 2400,
        declaredMonthlyExpenses: 4500,
        monthlyLoanRepayments: 650,
        loanBalances: 25000,
        creditCardLimits: 15000,
        loanTermYears: 30,
      },
      toLenderRules(lenderB),
    );
    expect([result.maxBorrowing, result.limitApplied, result.monthlyRepayment]).toEqual([
      926000,
      'SERVICING',
      5486.52,
    ]);
  });
});
