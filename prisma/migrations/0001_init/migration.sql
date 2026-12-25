-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Scenario" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "inputsJson" TEXT NOT NULL,
    "resultsJson" TEXT NOT NULL,
    "workloadName" TEXT,
    "serviceModel" TEXT,
    "deploymentModel" TEXT,
    "monthlyCost" DOUBLE PRECISION,
    "peakTraffic" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scenario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Scenario_createdAt_idx" ON "Scenario"("createdAt");

-- CreateIndex
CREATE INDEX "Scenario_serviceModel_idx" ON "Scenario"("serviceModel");

