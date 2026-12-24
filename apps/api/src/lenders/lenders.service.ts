import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toLenderResponse, type LenderResponse } from './lender.mapper';

@Injectable()
export class LendersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<LenderResponse[]> {
    const lenders = await this.prisma.lender.findMany({
      orderBy: { name: 'asc' },
    });
    return lenders.map(toLenderResponse);
  }
}
