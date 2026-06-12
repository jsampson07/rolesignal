export type SourceHealthStatus =
  | "disabled"
  | "never_run"
  | "running"
  | "failing"
  | "stale"
  | "healthy";

export type SourceRunSnapshot = {
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  errorMessage: string | null;
};

export type SourceHealthSummary = {
  healthStatus: SourceHealthStatus;
  healthLabel: string;
  lastRunAt: Date | null;
  lastRunStatus: string | null;
  lastFailureAt: Date | null;
  lastFailureMessage: string | null;
  isStale: boolean;
  staleAfter: Date | null;
};

export type DeriveSourceHealthInput = {
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  latestRun: SourceRunSnapshot | null;
  latestFailedRun: SourceRunSnapshot | null;
  now: Date;
  staleThresholdMs: number;
};
