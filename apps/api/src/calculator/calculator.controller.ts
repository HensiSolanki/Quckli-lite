import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CalculateDto } from './calculate.dto';
import { CalculatorService } from './calculator.service';

@Controller('calculate')
export class CalculatorController {
  constructor(private readonly calculator: CalculatorService) {}

  @Post()
  @HttpCode(200)
  calculate(@Body() body: CalculateDto) {
    return this.calculator.calculate(body);
  }
}
