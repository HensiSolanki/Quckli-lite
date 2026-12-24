import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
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

const case2Input = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12800,
  grossAnnualIncome: 160000,
  monthlyRentalIncome: 2400,
  declaredMonthlyExpenses: 4500,
  monthlyLoanRepayments: 650,
  loanBalances: 25000,
  creditCardLimits: 15000,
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

describe('Calculate and lenders (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('GET /lenders returns the seeded lender rules as numbers', async () => {
    const response = await request(app.getHttpServer())
      .get('/lenders')
      .expect(200);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Lender A',
          interestRate: 6.09,
          assessmentBuffer: 3,
          rentalShare: 0.8,
          maxDti: 6,
        }),
        expect.objectContaining({
          name: 'Lender B',
          interestRate: 5.89,
          maxDti: 7,
        }),
        expect.objectContaining({
          name: 'Lender C',
          interestRate: 6.29,
          maxDti: 6,
        }),
      ]),
    );
  });

  it('POST /calculate returns a result for every lender on valid input', async () => {
    const response = await request(app.getHttpServer())
      .post('/calculate')
      .send(validInput)
      .expect(200);

    expect(response.body.results).toHaveLength(3);
    expect(
      response.body.results.map((row: { lender: string }) => row.lender),
    ).toEqual(['Lender A', 'Lender B', 'Lender C']);
    expect(response.body.results[0]).toEqual(
      expect.objectContaining({
        lender: 'Lender A',
        maxBorrowing: 579000,
        limitApplied: 'SERVICING',
        monthlyRepayment: 3504.97,
      }),
    );
  });

  it('POST /calculate rejects invalid input with a message per field', async () => {
    const response = await request(app.getHttpServer())
      .post('/calculate')
      .send({
        ...validInput,
        dependants: 1.5,
        netMonthlyIncome: -1,
        loanTermYears: 0,
        extraField: true,
      })
      .expect(400);

    const messages: string[] = response.body.message;
    expect(messages).toEqual(
      expect.arrayContaining([
        'dependants must be a whole number',
        'netMonthlyIncome cannot be negative',
        'loanTermYears must be between 1 and 40',
        'property extraField should not exist',
      ]),
    );
  });

  it('POST /calculate matches reference case 2', async () => {
    const response = await request(app.getHttpServer())
      .post('/calculate')
      .send(case2Input)
      .expect(200);

    expect(
      response.body.results.map(
        (row: {
          maxBorrowing: number;
          limitApplied: string;
          monthlyRepayment: number;
        }) => [row.maxBorrowing, row.limitApplied, row.monthlyRepayment],
      ),
    ).toEqual([
      [935000, 'DTI', 5660.01],
      [926000, 'SERVICING', 5486.52],
      [935000, 'DTI', 5781.3],
    ]);
  });

  it('allows the configured web origin to call POST /calculate', async () => {
    const origin = 'http://localhost:3001';

    const preflight = await request(app.getHttpServer())
      .options('/calculate')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type')
      .expect(204);

    expect(preflight.headers['access-control-allow-origin']).toBe(origin);

    const response = await request(app.getHttpServer())
      .post('/calculate')
      .set('Origin', origin)
      .send(validInput)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(origin);
  });

  it('does not allow an unknown origin', async () => {
    const response = await request(app.getHttpServer())
      .post('/calculate')
      .set('Origin', 'http://evil.example')
      .send(validInput)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
