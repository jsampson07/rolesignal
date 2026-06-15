import type { SourceDiscoveryRunStatus } from "./source-discovery-run-status.js";

export const SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL =
  "all_with_careers_url";

export const SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES =
  "selected_companies";

export type SourceDiscoveryBatchScope =
  | typeof SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL
  | typeof SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES;

export type SourceDiscoveryRunFailureEntry = {
  companyId: string;
  companyName: string;
  code: string;
  message: string;
};

export type SourceDiscoveryRunResponse = {
  id: string;
  status: SourceDiscoveryRunStatus;
  scope: SourceDiscoveryBatchScope;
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
  run: SourceDiscoveryRunResponse;
};

export type GetSourceDiscoveryBatchRunResponse = {
  run: SourceDiscoveryRunResponse;
};

export type ListSourceDiscoveryBatchRunsResponse = {
  runs: SourceDiscoveryRunResponse[];
};
