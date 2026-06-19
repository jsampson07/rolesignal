import type { SourceHealthStatus } from "./company-source.js";

export type SourceAttentionReason =
  | "failing"
  | "never_run"
  | "stale"
  | "recent_connector_errors"
  | "recent_run_failures";

export type SourceAttentionSeverity = "critical" | "warning";

export type SourceHealthRollup = Record<SourceHealthStatus, number>;

export type SourceHealthOverviewOptions = {
  recentWindowHours: number;
  staleThresholdMs: number;
  recentWindowSince: string;
};

export type SourceHealthOverviewSummary = {
  totalSources: number;
  enabledSources: number;
  disabledSources: number;
  healthByStatus: SourceHealthRollup;
  needsAttentionCount: number;
  recentIngestionSuccessRate: number | null;
  recentConnectorErrors: number;
  totalOpenJobs: number;
};

export type SourceHealthProviderRollup = {
  provider: string;
  sourceCount: number;
  healthByStatus: SourceHealthRollup;
  needsAttentionCount: number;
  openJobCount: number;
  recentConnectorErrors: number;
};

export type SourceHealthOverviewRow = {
  id: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  healthStatus: SourceHealthStatus;
  healthLabel: string;
  lastSuccessfulRunAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastFailureAt: string | null;
  lastFailureMessage: string | null;
  isStale: boolean;
  staleAfter: string | null;
  openJobCount: number;
  recentSuccessfulRuns: number;
  recentFailedRuns: number;
  recentConnectorErrors: number;
  needsAttention: boolean;
  attentionReasons: SourceAttentionReason[];
  attentionSeverity: SourceAttentionSeverity | null;
};

export type SourceHealthOverview = {
  generatedAt: string;
  options: SourceHealthOverviewOptions;
  summary: SourceHealthOverviewSummary;
  providers: SourceHealthProviderRollup[];
  sources: SourceHealthOverviewRow[];
};

export type SourceHealthOverviewResponse = SourceHealthOverview;

export type SourceHealthOverviewFilters = {
  provider: string | "all";
  healthStatus: SourceHealthStatus | "all";
  enabled: "all" | "enabled" | "disabled";
  needsAttentionOnly: boolean;
};

export const DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS: SourceHealthOverviewFilters = {
  provider: "all",
  healthStatus: "all",
  enabled: "all",
  needsAttentionOnly: false,
};
