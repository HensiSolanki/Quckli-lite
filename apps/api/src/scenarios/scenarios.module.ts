import { Module } from '@nestjs/common';
import { CalculatorModule } from '../calculator/calculator.module';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';

@Module({
  imports: [CalculatorModule],
  controllers: [ScenariosController],
  providers: [ScenariosService],
})
export class ScenariosModule {}
