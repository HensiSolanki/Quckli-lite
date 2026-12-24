export type ApplicantType = 'single' | 'couple';
export type LimitApplied = 'SERVICING' | 'DTI';

/** Matches POST /calculate. Amounts are Australian dollars. */
export interface ClientInput {
  applicantType: ApplicantType;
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

/** One lender row from POST /calculate. The API does all of the maths. */
export interface LenderResult {
  lender: string;
  expensesUsed: number;
  surplus: number;
  servicingLimit: number;
  dtiLimit: number;
  maxBorrowing: number;
  limitApplied: LimitApplied;
  monthlyRepayment: number;
}

export interface CalculateResponse {
  results: LenderResult[];
}

export type FormValues = {
  applicantType: ApplicantType;
  dependants: string;
  netMonthlyIncome: string;
  grossAnnualIncome: string;
  monthlyRentalIncome: string;
  declaredMonthlyExpenses: string;
  monthlyLoanRepayments: string;
  loanBalances: string;
  creditCardLimits: string;
  loanTermYears: string;
};

export type FormField = keyof FormValues;
export type FieldErrors = Partial<Record<FormField, string>>;
