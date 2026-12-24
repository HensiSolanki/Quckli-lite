export interface ClientInput {
  applicantType: 'single' | 'couple';
  dependants: number;
  netMonthlyIncome: number;
  grossAnnualIncome: number;
  monthlyRentalIncome: number;
  declaredMonthlyExpenses: number;
  monthlyLoanRepayments: number;
  loanBalances: number;
  creditCardLimits: number;
  loanTermYears: number;
}

/** Rates are annual percentages (6.09). Shares are fractions (0.8). */
export interface LenderRules {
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

export interface LenderResult {
  lender: string;
  expensesUsed: number;
  surplus: number;
  servicingLimit: number;
  dtiLimit: number;
  maxBorrowing: number;
  limitApplied: 'SERVICING' | 'DTI';
  monthlyRepayment: number;
}

const roundCents = (value: number) => Math.round(value * 100) / 100;

/** Present value of $1 paid monthly. A 0% rate would divide by zero. */
function annuityFactor(annualRatePct: number, months: number): number {
  const r = annualRatePct / 100 / 12;
  return r === 0 ? months : (1 - Math.pow(1 + r, -months)) / r;
}

export function calculateForLender(input: ClientInput, rules: LenderRules): LenderResult {
  const months = input.loanTermYears * 12;

  const base = input.applicantType === 'couple' ? rules.minExpensesCouple : rules.minExpensesSingle;
  const minimum = base + rules.extraPerDependant * input.dependants;
  const expensesUsed = Math.max(input.declaredMonthlyExpenses, minimum);

  const surplus = roundCents(
    input.netMonthlyIncome +
      input.monthlyRentalIncome * rules.rentalShare -
      expensesUsed -
      input.monthlyLoanRepayments -
      input.creditCardLimits * rules.cardCommitment,
  );

  const assessmentRate = rules.interestRate + rules.assessmentBuffer;
  const servicingLimit =
    surplus > 0 ? roundCents(surplus * annuityFactor(assessmentRate, months)) : 0;

  const dtiLimit = Math.max(
    0,
    roundCents(input.grossAnnualIncome * rules.maxDti - input.loanBalances),
  );

  // On a tie we report SERVICING (the brief does not say).
  const limitApplied = dtiLimit < servicingLimit ? 'DTI' : 'SERVICING';
  const maxBorrowing = Math.floor(Math.min(servicingLimit, dtiLimit) / 1000) * 1000;
  const monthlyRepayment = roundCents(maxBorrowing / annuityFactor(rules.interestRate, months));

  return {
    lender: rules.name,
    expensesUsed,
    surplus,
    servicingLimit,
    dtiLimit,
    maxBorrowing,
    limitApplied,
    monthlyRepayment,
  };
}
