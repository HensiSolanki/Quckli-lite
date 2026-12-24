import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';

const case1Inputs = {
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

const case2Inputs = {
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

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('Scenarios (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    for (const lender of LENDERS) {
      await prisma.lender.upsert({
        where: { name: lender.name },
        update: lender,
        create: lender,
      });
    }
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.scenario.deleteMany({ where: { id: { in: createdIds } } });
    }
    await app.close();
  });

  it('POST /scenarios recalculates and ignores no client results because they are rejected', async () => {
    const rejected = await request(app.getHttpServer())
      .post('/scenarios')
      .send({
        name: 'Should fail',
        inputs: case1Inputs,
        results: [{ lender: 'Fake', maxBorrowing: 1 }],
      })
      .expect(400);

    expect(rejected.body.message).toEqual(
      expect.arrayContaining(['property results should not exist']),
    );

    const created = await request(app.getHttpServer())
      .post('/scenarios')
      .send({ name: '  Case 1 scenario  ', inputs: case1Inputs })
      .expect(201);

    createdIds.push(created.body.id);
    expect(created.body).toEqual(
      expect.objectContaining({
        name: 'Case 1 scenario',
        inputs: case1Inputs,
      }),
    );
    expect(created.body.results).toHaveLength(3);
    expect(created.body.results[0]).toEqual(
      expect.objectContaining({
        lender: 'Lender A',
        maxBorrowing: 579000,
        limitApplied: 'SERVICING',
        monthlyRepayment: 3504.97,
      }),
    );
  });

  it('GET /scenarios lists saved scenarios and GET /scenarios/:id reopens one', async () => {
    const created = await request(app.getHttpServer())
      .post('/scenarios')
      .send({ name: 'Listed scenario', inputs: case2Inputs })
      .expect(201);
    createdIds.push(created.body.id);

    const list = await request(app.getHttpServer()).get('/scenarios').expect(200);
    expect(list.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: created.body.id,
          name: 'Listed scenario',
          inputs: case2Inputs,
        }),
      ]),
    );

    const one = await request(app.getHttpServer())
      .get(`/scenarios/${created.body.id}`)
      .expect(200);
    expect(one.body.id).toBe(created.body.id);
    expect(one.body.results.map((row: { maxBorrowing: number }) => row.maxBorrowing)).toEqual([
      935000, 926000, 935000,
    ]);
  });

  it('PATCH /scenarios/:id recalculates from the new inputs', async () => {
    const created = await request(app.getHttpServer())
      .post('/scenarios')
      .send({ name: 'Before edit', inputs: case1Inputs })
      .expect(201);
    createdIds.push(created.body.id);

    const updated = await request(app.getHttpServer())
      .patch(`/scenarios/${created.body.id}`)
      .send({ name: 'After edit', inputs: case2Inputs })
      .expect(200);

    expect(updated.body.name).toBe('After edit');
    expect(updated.body.inputs).toEqual(case2Inputs);
    expect(
      updated.body.results.map(
        (row: { maxBorrowing: number; limitApplied: string; monthlyRepayment: number }) => [
          row.maxBorrowing,
          row.limitApplied,
          row.monthlyRepayment,
        ],
      ),
    ).toEqual([
      [935000, 'DTI', 5660.01],
      [926000, 'SERVICING', 5486.52],
      [935000, 'DTI', 5781.3],
    ]);
  });

  it('PATCH /scenarios/:id recalculates even when only the name changes', async () => {
    const created = await request(app.getHttpServer())
      .post('/scenarios')
      .send({ name: 'Stale results', inputs: case1Inputs })
      .expect(201);
    createdIds.push(created.body.id);

    await prisma.scenario.update({
      where: { id: created.body.id },
      data: { results: [{ lender: 'Fake', maxBorrowing: 1 }] },
    });

    const updated = await request(app.getHttpServer())
      .patch(`/scenarios/${created.body.id}`)
      .send({ name: 'Fresh results' })
      .expect(200);

    expect(updated.body.name).toBe('Fresh results');
    expect(updated.body.results[0].maxBorrowing).toBe(579000);
    expect(updated.body.results[0].lender).toBe('Lender A');
  });

  it('returns 404 for unknown scenario ids', async () => {
    await request(app.getHttpServer()).get(`/scenarios/${MISSING_ID}`).expect(404);
    await request(app.getHttpServer())
      .patch(`/scenarios/${MISSING_ID}`)
      .send({ name: 'Missing' })
      .expect(404);
    await request(app.getHttpServer()).get('/scenarios/not-a-uuid').expect(404);
  });

  it('rejects invalid scenario bodies', async () => {
    const response = await request(app.getHttpServer())
      .post('/scenarios')
      .send({
        name: '',
        inputs: { ...case1Inputs, loanTermYears: 0 },
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'name cannot be empty',
        'inputs.loanTermYears must be between 1 and 40',
      ]),
    );
  });
});
