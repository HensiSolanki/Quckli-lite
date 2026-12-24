import { Transform, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CalculateDto } from '../calculator/calculate.dto';

export class UpdateScenarioDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'name must be text' })
  @IsNotEmpty({ message: 'name cannot be empty' })
  @MaxLength(120, { message: 'name cannot exceed 120 characters' })
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @ValidateNested()
  @Type(() => CalculateDto)
  inputs?: CalculateDto;
}
