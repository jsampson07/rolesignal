-- CreateTable
CREATE TABLE "SourceDiscoveryRun" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "triggeredBy" TEXT NOT NULL DEFAULT 'admin',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "companiesConsidered" INTEGER NOT NULL DEFAULT 0,
    "companiesScanned" INTEGER NOT NULL DEFAULT 0,
    "companiesFailed" INTEGER NOT NULL DEFAULT 0,
    "companiesSkipped" INTEGER NOT NULL DEFAULT 0,
    "candidatesCreated" INTEGER NOT NULL DEFAULT 0,
    "candidatesUpdated" INTEGER NOT NULL DEFAULT 0,
    "candidatesSkipped" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "failures" JSONB,
    "queueJobId" TEXT,

    CONSTRAINT "SourceDiscoveryRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SourceDiscoveryRun_status_idx" ON "SourceDiscoveryRun"("status");

-- CreateIndex
CREATE INDEX "SourceDiscoveryRun_createdAt_idx" ON "SourceDiscoveryRun"("createdAt");
