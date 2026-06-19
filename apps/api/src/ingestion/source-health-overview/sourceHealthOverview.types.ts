import type { SourceHealthStatus } from "../../types/source-health.types.js";
import type { SourceHealthRollup } from "../metrics/ingestionMetricsTypes.js";

export const DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS = 168 as const;

export type SourceAttentionReason =
  | "failing"
  | "never_run"
  | "stale"
  | "recent_connector_errors"
  | "recent_run_failures";

export type SourceAttentionSeverity = "critical" | "warning";

export type SourceNeedsAttentionResult = {
  needsAttention: boolean;
  attentionReasons: SourceAttentionReason[];
  attentionSeverity: SourceAttentionSeverity | null;
};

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

export type CollectSourceHealthOverviewOptions = {
  recentWindowHours?: number;
  now?: Date;
  staleThresholdMs?: number;
};
