-- CreateTable
CREATE TABLE "SavedSearchRun" (
    "id" TEXT NOT NULL,
    "savedSearchId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "companySlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "matchCount" INTEGER NOT NULL DEFAULT 0,
    "newMatchCount" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,

    CONSTRAINT "SavedSearchRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedSearchMatch" (
    "id" TEXT NOT NULL,
    "savedSearchRunId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "isNewMatch" BOOLEAN NOT NULL,
    "matchedSignals" JSONB NOT NULL,
    "penalties" JSONB NOT NULL,

    CONSTRAINT "SavedSearchMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedSearchRun_savedSearchId_idx" ON "SavedSearchRun"("savedSearchId");

-- CreateIndex
CREATE INDEX "SavedSearchRun_savedSearchId_startedAt_idx" ON "SavedSearchRun"("savedSearchId", "startedAt");

-- CreateIndex
CREATE INDEX "SavedSearchMatch_savedSearchRunId_idx" ON "SavedSearchMatch"("savedSearchRunId");

-- CreateIndex
CREATE INDEX "SavedSearchMatch_jobId_idx" ON "SavedSearchMatch"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedSearchMatch_savedSearchRunId_jobId_key" ON "SavedSearchMatch"("savedSearchRunId", "jobId");

-- AddForeignKey
ALTER TABLE "SavedSearchRun" ADD CONSTRAINT "SavedSearchRun_savedSearchId_fkey" FOREIGN KEY ("savedSearchId") REFERENCES "SavedSearch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSearchMatch" ADD CONSTRAINT "SavedSearchMatch_savedSearchRunId_fkey" FOREIGN KEY ("savedSearchRunId") REFERENCES "SavedSearchRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSearchMatch" ADD CONSTRAINT "SavedSearchMatch_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
