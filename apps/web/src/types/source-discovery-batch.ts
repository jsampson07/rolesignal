export const SOURCE_DISCOVERY_RUN_STATUS_QUEUED = "queued";
export const SOURCE_DISCOVERY_RUN_STATUS_RUNNING = "running";
export const SOURCE_DISCOVERY_RUN_STATUS_COMPLETED = "completed";
export const SOURCE_DISCOVERY_RUN_STATUS_FAILED = "failed";

export const SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL =
  "all_with_careers_url";

export const SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES =
  "selected_companies";

export type SourceDiscoveryRunStatus =
  | typeof SOURCE_DISCOVERY_RUN_STATUS_QUEUED
  | typeof SOURCE_DISCOVERY_RUN_STATUS_RUNNING
  | typeof SOURCE_DISCOVERY_RUN_STATUS_COMPLETED
  | typeof SOURCE_DISCOVERY_RUN_STATUS_FAILED;

export type SourceDiscoveryRunFailureEntry = {
  companyId: string;
  companyName: string;
  code: string;
  message: string;
};

export type SourceDiscoveryBatchRun = {
  id: string;
  status: SourceDiscoveryRunStatus;
  scope: "all_with_careers_url" | "selected_companies";
  companyIds: string[] | null;
  triggeredBy: string;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  companiesConsidered: number;
  companiesScanned: number;
  companiesFailed: number;
  companiesSkipped: number;
  candidatesCreated: number;
  candidatesUpdated: number;
  candidatesSkipped: number;
  errorMessage: string | null;
  failures: SourceDiscoveryRunFailureEntry[];
  queueJobId: string | null;
};

export type CreateSourceDiscoveryBatchRunResponse = {
  run: SourceDiscoveryBatchRun;
};

export type GetSourceDiscoveryBatchRunResponse = {
  run: SourceDiscoveryBatchRun;
};

export type ListSourceDiscoveryBatchRunsResponse = {
  runs: SourceDiscoveryBatchRun[];
};

export type SourceDiscoveryBatchRunConflictResponse = {
  error: string;
  activeRun: SourceDiscoveryBatchRun | null;
};
