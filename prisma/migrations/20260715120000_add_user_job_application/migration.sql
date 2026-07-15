-- CreateTable
CREATE TABLE "UserJobApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserJobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserJobApplication_userId_idx" ON "UserJobApplication"("userId");

-- CreateIndex
CREATE INDEX "UserJobApplication_jobId_idx" ON "UserJobApplication"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "UserJobApplication_userId_jobId_key" ON "UserJobApplication"("userId", "jobId");

-- AddForeignKey
ALTER TABLE "UserJobApplication" ADD CONSTRAINT "UserJobApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserJobApplication" ADD CONSTRAINT "UserJobApplication_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
