-- Enable trigram matching for ILIKE candidate filters on open jobs.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "Job_open_title_trgm_idx" ON "Job" USING GIN ("title" gin_trgm_ops) WHERE "status" = 'open';
