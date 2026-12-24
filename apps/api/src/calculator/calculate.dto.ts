import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, Max, Min } from 'class-validator';

export class CalculateDto {
  @IsIn(['single', 'couple'], {
    message: 'applicantType must be "single" or "couple"',
  })
  applicantType: 'single' | 'couple';

  @Type(() => Number)
  @IsInt({ message: 'dependants must be a whole number' })
  @Min(0, { message: 'dependants cannot be negative' })
  @Max(20, { message: 'dependants cannot exceed 20' })
  dependants: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'netMonthlyIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'netMonthlyIncome cannot be negative' })
  @Max(1_000_000, { message: 'netMonthlyIncome cannot exceed 1000000' })
  netMonthlyIncome: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'grossAnnualIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'grossAnnualIncome cannot be negative' })
  @Max(20_000_000, { message: 'grossAnnualIncome cannot exceed 20000000' })
  grossAnnualIncome: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'monthlyRentalIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'monthlyRentalIncome cannot be negative' })
  @Max(1_000_000, { message: 'monthlyRentalIncome cannot exceed 1000000' })
  monthlyRentalIncome: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'declaredMonthlyExpenses must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'declaredMonthlyExpenses cannot be negative' })
  @Max(1_000_000, { message: 'declaredMonthlyExpenses cannot exceed 1000000' })
  declaredMonthlyExpenses: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'monthlyLoanRepayments must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'monthlyLoanRepayments cannot be negative' })
  @Max(1_000_000, { message: 'monthlyLoanRepayments cannot exceed 1000000' })
  monthlyLoanRepayments: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'loanBalances must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'loanBalances cannot be negative' })
  @Max(100_000_000, { message: 'loanBalances cannot exceed 100000000' })
  loanBalances: number;

  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'creditCardLimits must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'creditCardLimits cannot be negative' })
  @Max(5_000_000, { message: 'creditCardLimits cannot exceed 5000000' })
  creditCardLimits: number;

  @Type(() => Number)
  @IsInt({ message: 'loanTermYears must be a whole number of years' })
  @Min(1, { message: 'loanTermYears must be between 1 and 40' })
  @Max(40, { message: 'loanTermYears must be between 1 and 40' })
  loanTermYears: number;
}
