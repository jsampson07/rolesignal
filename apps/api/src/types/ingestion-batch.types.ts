import type { CompanySourceResponse } from "./company-source.types.js";

export const BATCH_INGESTION_MAX_SOURCES = 100;

export const INGESTION_SOURCES_DEFAULT_LIMIT = 500;

export type IngestionSourceListItem = CompanySourceResponse & {
  company: {
    id: string;
    name: string;
    slug: string;
  };
};

export type ListIngestionSourcesResult = {
  sources: IngestionSourceListItem[];
};

export type BatchIngestionRowStatus = "queued" | "failed";

export type BatchIngestionQueuedRowResult = {
  companySourceId: string;
  status: "queued";
  companyId: string;
  companyName: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  jobId: string;
  queueName: string;
  jobName: string;
  triggeredBy: string;
  ingestionRunId: null;
};

export type BatchIngestionFailedRowResult = {
  companySourceId: string;
  status: "failed";
  code: string;
  error: string;
  companyId?: string;
  companyName?: string;
  provider?: string;
  externalId?: string;
  displayName?: string | null;
  ingestionRunId: null;
};

export type BatchIngestionRowResult =
  | BatchIngestionQueuedRowResult
  | BatchIngestionFailedRowResult;

export type BatchIngestionSummary = {
  total: number;
  queued: number;
  failed: number;
};

export type BatchEnqueueIngestionResult = {
  summary: BatchIngestionSummary;
  results: BatchIngestionRowResult[];
};
