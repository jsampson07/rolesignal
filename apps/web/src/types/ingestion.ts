import type { SourceHealthStatus } from "./company-source.js";

export type IngestionRunListItem = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
};

export type IngestionRunsResponse = {
  companySourceId: string;
  runs: IngestionRunListItem[];
};

export type EnqueueIngestionResponse = {
  status: "queued";
  queueName: string;
  jobName: string;
  jobId: string;
  companySourceId: string;
  triggeredBy: string;
};

export type IngestionConnectorError = {
  id: string;
  code: string;
  message: string;
  retryable: boolean;
  rawContext: unknown;
  createdAt: string;
};

export type IngestionRunCompanySource = {
  id: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  company: {
    id: string;
    name: string;
    slug: string;
  };
};

export type IngestionRunDetail = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  companySource: IngestionRunCompanySource;
  connectorErrors: IngestionConnectorError[];
};

export type IngestionSourceListItem = {
  id: string;
  companyId: string;
  company: {
    id: string;
    name: string;
    slug: string;
  };
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: string | null;
  createdAt: string;
  updatedAt: string;
  healthStatus: SourceHealthStatus;
  healthLabel: string;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastFailureAt: string | null;
  lastFailureMessage: string | null;
  isStale: boolean;
  staleAfter: string | null;
};

export type ListIngestionSourcesResponse = {
  sources: IngestionSourceListItem[];
};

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

export type BatchEnqueueIngestionResponse = {
  summary: BatchIngestionSummary;
  results: BatchIngestionRowResult[];
};

export type RecentBatchIngestionQueuedSource = {
  companySourceId: string;
  companyId: string;
  companyName: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  jobId: string;
};

export type RecentBatchIngestionFailure = {
  companySourceId: string;
  companyName: string | null;
  provider: string | null;
  externalId: string | null;
  displayName: string | null;
  error: string;
};

export type RecentBatchIngestionFeedback = {
  queued: RecentBatchIngestionQueuedSource[];
  failed: RecentBatchIngestionFailure[];
};
