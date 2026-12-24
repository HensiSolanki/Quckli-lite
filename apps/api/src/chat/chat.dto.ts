import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CalculateDto } from '../calculator/calculate.dto';

export class ChatMessageDto {
  @IsIn(['user', 'assistant'], {
    message: 'role must be "user" or "assistant"',
  })
  role: 'user' | 'assistant';

  @IsString({ message: 'content must be text' })
  @MinLength(1, { message: 'content cannot be empty' })
  @MaxLength(4000, { message: 'content cannot exceed 4000 characters' })
  content: string;
}

export class ChatDto {
  @IsDefined({ message: 'inputs are required' })
  @ValidateNested()
  @Type(() => CalculateDto)
  inputs: CalculateDto;

  @IsArray({ message: 'messages must be a list' })
  @ArrayMinSize(1, { message: 'messages must include at least one message' })
  @ArrayMaxSize(20, { message: 'messages cannot exceed 20 items' })
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  messages: ChatMessageDto[];
}

/** Optional calculator fields the model may override. Same rules as POST /calculate. */
export class CalculateOverridesDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['single', 'couple'], {
    message: 'applicantType must be "single" or "couple"',
  })
  applicantType?: 'single' | 'couple';

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt({ message: 'dependants must be a whole number' })
  @Min(0, { message: 'dependants cannot be negative' })
  @Max(20, { message: 'dependants cannot exceed 20' })
  dependants?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'netMonthlyIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'netMonthlyIncome cannot be negative' })
  @Max(1_000_000, { message: 'netMonthlyIncome cannot exceed 1000000' })
  netMonthlyIncome?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'grossAnnualIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'grossAnnualIncome cannot be negative' })
  @Max(20_000_000, { message: 'grossAnnualIncome cannot exceed 20000000' })
  grossAnnualIncome?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'monthlyRentalIncome must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'monthlyRentalIncome cannot be negative' })
  @Max(1_000_000, { message: 'monthlyRentalIncome cannot exceed 1000000' })
  monthlyRentalIncome?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'declaredMonthlyExpenses must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'declaredMonthlyExpenses cannot be negative' })
  @Max(1_000_000, { message: 'declaredMonthlyExpenses cannot exceed 1000000' })
  declaredMonthlyExpenses?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'monthlyLoanRepayments must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'monthlyLoanRepayments cannot be negative' })
  @Max(1_000_000, { message: 'monthlyLoanRepayments cannot exceed 1000000' })
  monthlyLoanRepayments?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'loanBalances must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'loanBalances cannot be negative' })
  @Max(100_000_000, { message: 'loanBalances cannot exceed 100000000' })
  loanBalances?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'creditCardLimits must be a dollar amount with at most 2 decimal places' },
  )
  @Min(0, { message: 'creditCardLimits cannot be negative' })
  @Max(5_000_000, { message: 'creditCardLimits cannot exceed 5000000' })
  creditCardLimits?: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt({ message: 'loanTermYears must be a whole number of years' })
  @Min(1, { message: 'loanTermYears must be between 1 and 40' })
  @Max(40, { message: 'loanTermYears must be between 1 and 40' })
  loanTermYears?: number;
}
