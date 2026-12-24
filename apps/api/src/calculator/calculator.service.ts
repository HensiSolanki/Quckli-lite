import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { toLenderRules } from '../lenders/lender.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { calculateForLender, type ClientInput, type LenderResult } from './calculator';

@Injectable()
export class CalculatorService {
  constructor(private readonly prisma: PrismaService) {}

  async calculate(input: ClientInput): Promise<{ results: LenderResult[] }> {
    const lenders = await this.prisma.lender.findMany({
      orderBy: { name: 'asc' },
    });
    if (lenders.length === 0) {
      throw new ServiceUnavailableException('No lenders are configured');
    }
    return {
      results: lenders.map((lender) =>
        calculateForLender(input, toLenderRules(lender)),
      ),
    };
  }
}
