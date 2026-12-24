import { calculateForLender, ClientInput, LenderRules } from './calculator';

const lender = (name: string, v: number[]): LenderRules => ({
  name,
  interestRate: v[0], assessmentBuffer: v[1], rentalShare: v[2], cardCommitment: v[3],
  minExpensesSingle: v[4], minExpensesCouple: v[5], extraPerDependant: v[6], maxDti: v[7],
});

const LENDERS = [
  lender('A', [6.09, 3.0, 0.8, 0.03, 2500, 3700, 900, 6]),
  lender('B', [5.89, 3.0, 0.75, 0.038, 2700, 4000, 1000, 7]),
  lender('C', [6.29, 2.5, 0.85, 0.03, 2400, 3500, 800, 6]),
];

const case1: ClientInput = {
  applicantType: 'single', dependants: 0, netMonthlyIncome: 7500, grossAnnualIncome: 130000,
  monthlyRentalIncome: 0, declaredMonthlyExpenses: 2200, monthlyLoanRepayments: 0,
  loanBalances: 0, creditCardLimits: 10000, loanTermYears: 30,
};
const case2: ClientInput = {
  applicantType: 'couple', dependants: 2, netMonthlyIncome: 12800, grossAnnualIncome: 160000,
  monthlyRentalIncome: 2400, declaredMonthlyExpenses: 4500, monthlyLoanRepayments: 650,
  loanBalances: 25000, creditCardLimits: 15000, loanTermYears: 30,
};
const case3: ClientInput = {
  applicantType: 'single', dependants: 1, netMonthlyIncome: 4000, grossAnnualIncome: 65000,
  monthlyRentalIncome: 0, declaredMonthlyExpenses: 3000, monthlyLoanRepayments: 600,
  loanBalances: 20000, creditCardLimits: 5000, loanTermYears: 30,
};

const run = (input: ClientInput) =>
  LENDERS.map((l) => {
    const r = calculateForLender(input, l);
    return [r.maxBorrowing, r.limitApplied, r.monthlyRepayment];
  });

describe('reference cases', () => {
  it('case 1', () => {
    expect(run(case1)).toEqual([
      [579000, 'SERVICING', 3504.97],
      [554000, 'SERVICING', 3282.43],
      [607000, 'SERVICING', 3753.21],
    ]);
  });
  it('case 2', () => {
    expect(run(case2)).toEqual([
      [935000, 'DTI', 5660.01],
      [926000, 'SERVICING', 5486.52],
      [935000, 'DTI', 5781.3],
    ]);
  });
  it('case 3', () => {
    expect(run(case3)).toEqual([
      [0, 'SERVICING', 0],
      [0, 'SERVICING', 0],
      [6000, 'SERVICING', 37.1],
    ]);
  });
});

describe('edge cases', () => {
  it('never returns a negative DTI limit', () => {
    const r = calculateForLender({ ...case1, loanBalances: 5_000_000 }, LENDERS[0]);
    expect(r.dtiLimit).toBe(0);
    expect(r.maxBorrowing).toBe(0);
  });
  it('handles a 0% rate with no buffer', () => {
    const free = { ...LENDERS[0], interestRate: 0, assessmentBuffer: 0 };
    const r = calculateForLender(case1, free);
    expect(Number.isFinite(r.monthlyRepayment)).toBe(true);
  });
});
