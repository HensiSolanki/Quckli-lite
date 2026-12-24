import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

// Values from the brief. Strings keep decimals exact on the way into Postgres.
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

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    for (const lender of LENDERS) {
      // Upsert by name so re-running resets each lender to the brief's values without duplicating rows.
      await prisma.lender.upsert({
        where: { name: lender.name },
        update: lender,
        create: lender,
      });
    }
    console.log(`Seeded ${LENDERS.length} lenders.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
