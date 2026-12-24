-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Lender" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "interestRate" DECIMAL(5,2) NOT NULL,
    "assessmentBuffer" DECIMAL(5,2) NOT NULL,
    "rentalShare" DECIMAL(5,4) NOT NULL,
    "cardCommitment" DECIMAL(5,4) NOT NULL,
    "minExpensesSingle" DECIMAL(12,2) NOT NULL,
    "minExpensesCouple" DECIMAL(12,2) NOT NULL,
    "extraPerDependant" DECIMAL(12,2) NOT NULL,
    "maxDti" DECIMAL(5,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Scenario" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "inputs" JSONB NOT NULL,
    "results" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scenario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lender_name_key" ON "Lender"("name");

