process.env.CHAT_RATE_LIMIT = '1000';

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { LlmService } from '../src/chat/llm.service';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';

const validInput = {
  applicantType: 'single',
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

const LENDERS = [
  {
    name: 'Lender A',
    interestRate: '6.09',
    assessmentBuffer: '3.00',
    rentalShare: '0.80',
    cardCommitment: '0.030',
    minExpensesSingle: '2500',
    minExpensesCouple: '3700',
    extraPerDependant: '900',
    maxDti: '6',
  },
  {
    name: 'Lender B',
    interestRate: '5.89',
    assessmentBuffer: '3.00',
    rentalShare: '0.75',
    cardCommitment: '0.038',
    minExpensesSingle: '2700',
    minExpensesCouple: '4000',
    extraPerDependant: '1000',
    maxDti: '7',
  },
  {
    name: 'Lender C',
    interestRate: '6.29',
    assessmentBuffer: '2.50',
    rentalShare: '0.85',
    cardCommitment: '0.030',
    minExpensesSingle: '2400',
    minExpensesCouple: '3500',
    extraPerDependant: '800',
    maxDti: '6',
  },
];

describe('Chat (e2e)', () => {
  let app: INestApplication<App>;
  const llm = {
    isConfigured: () => true,
    timeoutMs: () => 25_000,
    complete: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LlmService)
      .useValue(llm)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const prisma = app.get(PrismaService);
    for (const lender of LENDERS) {
      await prisma.lender.upsert({
        where: { name: lender.name },
        update: lender,
        create: lender,
      });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    llm.complete.mockReset();
  });

  it('POST /chat rejects a body that fails calculate validation', async () => {
    const response = await request(app.getHttpServer())
      .post('/chat')
      .send({
        inputs: { ...validInput, loanTermYears: 0 },
        messages: [{ role: 'user', content: 'Why Lender C?' }],
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining(['inputs.loanTermYears must be between 1 and 40']),
    );
  });

  it('POST /chat merges tool overrides and returns calculator results', async () => {
    llm.complete
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [
          {
            id: 'call_1',
            name: 'calculate_borrowing_power',
            arguments: '{"creditCardLimits":5000}',
          },
        ],
        usage: { promptTokens: 11, completionTokens: 5, totalTokens: 16 },
      })
      .mockResolvedValueOnce({
        content: 'Lender A: updated borrowing (SERVICING).',
        toolCalls: [],
        usage: { promptTokens: 18, completionTokens: 9, totalTokens: 27 },
      });

    const response = await request(app.getHttpServer())
      .post('/chat')
      .send({
        inputs: validInput,
        messages: [
          {
            role: 'user',
            content: 'How much would the limit change if the credit card limit dropped to $5,000?',
          },
        ],
      })
      .expect(200);

    expect(response.body.reply).toContain('Lender A');
    expect(response.body.toolResults).toHaveLength(1);
    expect(response.body.toolResults[0].inputs.creditCardLimits).toBe(5000);
    expect(response.body.toolResults[0].results).toHaveLength(3);
    expect(response.body.toolResults[0].results[0]).toEqual(
      expect.objectContaining({
        lender: 'Lender A',
        limitApplied: expect.stringMatching(/SERVICING|DTI/),
      }),
    );
  });
});

describe('Chat without a configured model (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LlmService)
      .useValue({
        isConfigured: () => false,
        timeoutMs: () => 25_000,
        complete: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /chat returns a clear error when the assistant is not configured', async () => {
    const response = await request(app.getHttpServer())
      .post('/chat')
      .send({
        inputs: validInput,
        messages: [{ role: 'user', content: 'Why can this client borrow more from Lender C?' }],
      })
      .expect(503);

    expect(response.body.message).toBe(
      'The assistant is not configured. The calculator still works.',
    );
  });
});
