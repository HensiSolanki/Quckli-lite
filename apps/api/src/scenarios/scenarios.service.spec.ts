import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CalculatorService } from '../calculator/calculator.service';
import { PrismaService } from '../prisma/prisma.service';
import { ScenariosService } from './scenarios.service';

const inputs = {
  applicantType: 'single' as const,
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130000,
  monthlyRentalIncome: 0,
  declaredMonthlyExpenses: 2200,
  monthlyLoanRepayments: 0,
  loanBalances: 0,
  creditCardLimits: 10000,
  loanTermYears: 30,
};

const results = [
  {
    lender: 'Lender A',
    expensesUsed: 2500,
    surplus: 4700,
    servicingLimit: 579123.45,
    dtiLimit: 780000,
    maxBorrowing: 579000,
    limitApplied: 'SERVICING' as const,
    monthlyRepayment: 3504.97,
  },
];

describe('ScenariosService', () => {
  const prisma = {
    scenario: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const calculator = { calculate: jest.fn() };
  let service: ScenariosService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ScenariosService,
        { provide: PrismaService, useValue: prisma },
        { provide: CalculatorService, useValue: calculator },
      ],
    }).compile();
    service = moduleRef.get(ScenariosService);
  });

  it('recalculates on create and stores the server results', async () => {
    calculator.calculate.mockResolvedValue({ results });
    prisma.scenario.create.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Case 1',
      inputs,
      results,
      createdAt: new Date('2026-12-24T08:00:00.000Z'),
      updatedAt: new Date('2026-12-24T08:00:00.000Z'),
    });

    const saved = await service.create({ name: 'Case 1', inputs });

    expect(calculator.calculate).toHaveBeenCalledWith(inputs);
    expect(prisma.scenario.create).toHaveBeenCalledWith({
      data: { name: 'Case 1', inputs, results },
    });
    expect(saved.results).toEqual(results);
  });

  it('returns 404 when the id is unknown', async () => {
    prisma.scenario.findUnique.mockResolvedValue(null);
    await expect(
      service.findOne('00000000-0000-4000-8000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an empty update', async () => {
    await expect(
      service.update('11111111-1111-4111-8111-111111111111', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.scenario.update).not.toHaveBeenCalled();
  });

  it('recalculates on a name-only update using the stored inputs', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    prisma.scenario.findUnique.mockResolvedValue({
      id,
      name: 'Old name',
      inputs,
      results: [{ lender: 'stale' }],
      createdAt: new Date('2026-12-24T08:00:00.000Z'),
      updatedAt: new Date('2026-12-24T08:00:00.000Z'),
    });
    calculator.calculate.mockResolvedValue({ results });
    prisma.scenario.update.mockResolvedValue({
      id,
      name: 'New name',
      inputs,
      results,
      createdAt: new Date('2026-12-24T08:00:00.000Z'),
      updatedAt: new Date('2026-12-24T09:00:00.000Z'),
    });

    const updated = await service.update(id, { name: 'New name' });

    expect(calculator.calculate).toHaveBeenCalledWith(inputs);
    expect(prisma.scenario.update).toHaveBeenCalledWith({
      where: { id },
      data: { name: 'New name', inputs, results },
    });
    expect(updated.results).toEqual(results);
  });
});
