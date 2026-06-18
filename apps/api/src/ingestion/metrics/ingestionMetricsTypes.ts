import type { SourceHealthStatus } from "../../types/source-health.types.js";

export const INGESTION_METRICS_REPORT_SCHEMA_VERSION = 1 as const;

export type IngestionMetricsOutputFormat = "json" | "md" | "both";

export type RunIngestionMetricsReportOptions = {
  recentWindowHours: number;
  topFailingSourcesLimit: number;
  now?: Date;
  staleThresholdMs?: number;
};

export type DurationMsStats = {
  min: number | null;
  avg: number | null;
  max: number | null;
  sampleCount: number;
};

export type CountByProvider = Record<string, number>;

export type CountByStatus = Record<string, number>;

export type SourceHealthRollup = Record<SourceHealthStatus, number>;

export type TopFailingSourceEntry = {
  companySourceId: string;
  companyName: string;
  companySlug: string;
  provider: string;
  externalId: string;
  failedRunsInWindow: number;
  lastFailureAt: string | null;
  lastFailureMessage: string | null;
};

export type IngestionMetricsReportOptions = {
  recentWindowHours: number;
  staleThresholdMs: number;
  topFailingSourcesLimit: number;
};

export type IngestionMetricsReportSummary = {
  companies: number;
  companiesWithEnabledSource: number;
  companiesWithOpenJob: number;
  companySources: number;
  enabledSources: number;
  disabledSources: number;
  openJobs: number;
  closedJobs: number;
  rawJobPosts: number;
  ingestionRuns: number;
  connectorErrors: number;
  discoveredSources: number;
};

export type IngestionMetricsReport = {
  schemaVersion: typeof INGESTION_METRICS_REPORT_SCHEMA_VERSION;
  generatedAt: string;
  options: IngestionMetricsReportOptions;
  summary: IngestionMetricsReportSummary;
  companies: {
    total: number;
    withEnabledSource: number;
    withOpenJob: number;
  };
  sources: {
    total: number;
    enabled: number;
    disabled: number;
    byProvider: CountByProvider;
    healthByStatus: SourceHealthRollup;
    neverRun: number;
    fresh: number;
    withRecentSuccess: number;
    withRecentFailure: number;
    stale: number;
    failing: number;
  };
  ingestionRuns: {
    total: number;
    byStatus: CountByStatus;
    recentWindow: {
      since: string;
      total: number;
      byStatus: CountByStatus;
      successRate: number | null;
    };
    durationMs: DurationMsStats;
    jobCounters: {
      totalFetched: number;
      totalCreated: number;
      totalUpdated: number;
      totalClosed: number;
      recentWindow: {
        fetched: number;
        created: number;
        updated: number;
        closed: number;
      };
    };
  };
  connectorErrors: {
    total: number;
    recentWindowTotal: number;
    byCode: Array<{ code: string; count: number }>;
    byProvider: Array<{ provider: string; count: number }>;
    retryableCount: number;
    nonRetryableCount: number;
  };
  jobs: {
    total: number;
    open: number;
    closed: number;
    reopened: number;
    withoutSource: number;
    byProvider: CountByProvider;
    firstSeenAt: { min: string | null; max: string | null };
    lastSeenAt: { min: string | null; max: string | null };
    missingRunCountDistribution: Record<string, number>;
  };
  rawJobPosts: {
    total: number;
    byProvider: CountByProvider;
  };
  sourceDiscovery: {
    candidates: {
      total: number;
      byStatus: CountByStatus;
      byProvider: CountByProvider;
      converted: number;
      conversionRate: number | null;
    };
    runs: {
      total: number;
      byStatus: CountByStatus;
      durationMs: DurationMsStats;
      counters: {
        companiesConsidered: number;
        companiesScanned: number;
        companiesFailed: number;
        companiesSkipped: number;
        candidatesCreated: number;
        candidatesUpdated: number;
        candidatesSkipped: number;
      };
    };
  };
  topFailingSources: TopFailingSourceEntry[];
};
