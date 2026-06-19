-- CreateIndex
CREATE INDEX "Job_status_roleFamily_idx" ON "Job"("status", "roleFamily");

-- CreateIndex
CREATE INDEX "Job_status_seniority_idx" ON "Job"("status", "seniority");
