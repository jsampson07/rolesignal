-- CreateTable
CREATE TABLE "DiscoveredCompanySource" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "companyName" TEXT,
    "websiteUrl" TEXT,
    "careersUrl" TEXT,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "confidence" DOUBLE PRECISION NOT NULL,
    "evidence" JSONB,
    "errorMessage" TEXT,
    "convertedCompanySourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveredCompanySource_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveredCompanySource_convertedCompanySourceId_key" ON "DiscoveredCompanySource"("convertedCompanySourceId");

-- CreateIndex
CREATE INDEX "DiscoveredCompanySource_companyId_idx" ON "DiscoveredCompanySource"("companyId");

-- CreateIndex
CREATE INDEX "DiscoveredCompanySource_status_idx" ON "DiscoveredCompanySource"("status");

-- CreateIndex
CREATE INDEX "DiscoveredCompanySource_status_createdAt_idx" ON "DiscoveredCompanySource"("status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscoveredCompanySource_provider_externalId_idx" ON "DiscoveredCompanySource"("provider", "externalId");

-- CreateIndex
CREATE INDEX "DiscoveredCompanySource_companyId_provider_externalId_idx" ON "DiscoveredCompanySource"("companyId", "provider", "externalId");

-- AddForeignKey
ALTER TABLE "DiscoveredCompanySource" ADD CONSTRAINT "DiscoveredCompanySource_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveredCompanySource" ADD CONSTRAINT "DiscoveredCompanySource_convertedCompanySourceId_fkey" FOREIGN KEY ("convertedCompanySourceId") REFERENCES "CompanySource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
