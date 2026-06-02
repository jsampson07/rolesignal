/*
  Warnings:

  - A unique constraint covering the columns `[companySourceId,externalJobId]` on the table `Job` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "companySourceId" TEXT,
ADD COLUMN     "externalJobId" TEXT;

-- CreateTable
CREATE TABLE "CompanySource" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "displayName" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastSuccessfulRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanySource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestionRun" (
    "id" TEXT NOT NULL,
    "companySourceId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "jobsFetched" INTEGER NOT NULL DEFAULT 0,
    "jobsCreated" INTEGER NOT NULL DEFAULT 0,
    "jobsUpdated" INTEGER NOT NULL DEFAULT 0,
    "jobsClosed" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "triggeredBy" TEXT NOT NULL,

    CONSTRAINT "IngestionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectorError" (
    "id" TEXT NOT NULL,
    "ingestionRunId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "retryable" BOOLEAN NOT NULL,
    "rawContext" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConnectorError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawJobPost" (
    "id" TEXT NOT NULL,
    "companySourceId" TEXT NOT NULL,
    "externalJobId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "ingestionRunId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RawJobPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CompanySource_companyId_idx" ON "CompanySource"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanySource_companyId_provider_externalId_key" ON "CompanySource"("companyId", "provider", "externalId");

-- CreateIndex
CREATE INDEX "IngestionRun_companySourceId_idx" ON "IngestionRun"("companySourceId");

-- CreateIndex
CREATE INDEX "IngestionRun_startedAt_idx" ON "IngestionRun"("startedAt");

-- CreateIndex
CREATE INDEX "ConnectorError_ingestionRunId_idx" ON "ConnectorError"("ingestionRunId");

-- CreateIndex
CREATE INDEX "RawJobPost_companySourceId_externalJobId_idx" ON "RawJobPost"("companySourceId", "externalJobId");

-- CreateIndex
CREATE INDEX "RawJobPost_ingestionRunId_idx" ON "RawJobPost"("ingestionRunId");

-- CreateIndex
CREATE INDEX "Job_companySourceId_idx" ON "Job"("companySourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Job_companySourceId_externalJobId_key" ON "Job"("companySourceId", "externalJobId");

-- AddForeignKey
ALTER TABLE "CompanySource" ADD CONSTRAINT "CompanySource_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngestionRun" ADD CONSTRAINT "IngestionRun_companySourceId_fkey" FOREIGN KEY ("companySourceId") REFERENCES "CompanySource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectorError" ADD CONSTRAINT "ConnectorError_ingestionRunId_fkey" FOREIGN KEY ("ingestionRunId") REFERENCES "IngestionRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawJobPost" ADD CONSTRAINT "RawJobPost_companySourceId_fkey" FOREIGN KEY ("companySourceId") REFERENCES "CompanySource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawJobPost" ADD CONSTRAINT "RawJobPost_ingestionRunId_fkey" FOREIGN KEY ("ingestionRunId") REFERENCES "IngestionRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_companySourceId_fkey" FOREIGN KEY ("companySourceId") REFERENCES "CompanySource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
