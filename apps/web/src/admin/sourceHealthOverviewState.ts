import type { SourceAttentionReason, SourceAttentionSeverity } from "../types/source-health-overview.js";
import type { SourceHealthOverviewRow } from "../types/source-health-overview.js";
import type { SourceHealthOverviewFilters } from "../types/source-health-overview.js";
import type { SourceHealthStatus } from "../types/company-source.js";

export { DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS } from "../types/source-health-overview.js";

export const SOURCE_ATTENTION_SEVERITY_RANK: Record<SourceAttentionSeverity, number> = {
  critical: 0,
  warning: 1,
};

export const SOURCE_HEALTH_STATUS_SORT_RANK: Record<SourceHealthStatus, number> = {
  failing: 0,
  never_run: 1,
  stale: 2,
  running: 3,
  healthy: 4,
  disabled: 5,
};

export function formatAttentionReasonLabel(reason: SourceAttentionReason): string {
  switch (reason) {
    case "failing":
      return "Failing";
    case "never_run":
      return "Never ingested";
    case "stale":
      return "Stale data";
    case "recent_connector_errors":
      return "Connector errors";
    case "recent_run_failures":
      return "Recent failures";
  }
}

export function formatRecentSuccessRate(value: number | null): string {
  if (value === null) {
    return "n/a";
  }

  return `${(value * 100).toFixed(1)}%`;
}

export function formatStaleThresholdHours(staleThresholdMs: number): string {
  const hours = staleThresholdMs / (60 * 60 * 1000);
  if (hours >= 1) {
    return `${hours % 1 === 0 ? hours.toFixed(0) : hours.toFixed(1)}h`;
  }

  return `${Math.round(staleThresholdMs / (60 * 1000))}m`;
}

export function compareSourceHealthRows(
  left: SourceHealthOverviewRow,
  right: SourceHealthOverviewRow,
): number {
  if (left.needsAttention !== right.needsAttention) {
    return left.needsAttention ? -1 : 1;
  }

  if (left.needsAttention && right.needsAttention) {
    const leftSeverity = left.attentionSeverity ?? "warning";
    const rightSeverity = right.attentionSeverity ?? "warning";
    const severityCompare =
      SOURCE_ATTENTION_SEVERITY_RANK[leftSeverity] -
      SOURCE_ATTENTION_SEVERITY_RANK[rightSeverity];
    if (severityCompare !== 0) {
      return severityCompare;
    }
  }

  const statusCompare =
    SOURCE_HEALTH_STATUS_SORT_RANK[left.healthStatus] -
    SOURCE_HEALTH_STATUS_SORT_RANK[right.healthStatus];
  if (statusCompare !== 0) {
    return statusCompare;
  }

  const companyCompare = left.companyName.localeCompare(right.companyName);
  if (companyCompare !== 0) {
    return companyCompare;
  }

  return (left.displayName ?? left.externalId).localeCompare(
    right.displayName ?? right.externalId,
  );
}

export function filterSourceHealthRows(
  sources: SourceHealthOverviewRow[],
  filters: SourceHealthOverviewFilters,
): SourceHealthOverviewRow[] {
  return sources.filter((source) => {
    if (filters.needsAttentionOnly && !source.needsAttention) {
      return false;
    }

    if (filters.provider !== "all" && source.provider !== filters.provider) {
      return false;
    }

    if (filters.healthStatus !== "all" && source.healthStatus !== filters.healthStatus) {
      return false;
    }

    if (filters.enabled === "enabled" && !source.enabled) {
      return false;
    }

    if (filters.enabled === "disabled" && source.enabled) {
      return false;
    }

    return true;
  });
}

export function sortSourceHealthRows(
  sources: SourceHealthOverviewRow[],
): SourceHealthOverviewRow[] {
  return [...sources].sort(compareSourceHealthRows);
}

export function listProviderOptions(
  sources: SourceHealthOverviewRow[],
): string[] {
  return [...new Set(sources.map((source) => source.provider))].sort((left, right) =>
    left.localeCompare(right),
  );
}

export function attentionChipClassName(
  severity: SourceAttentionSeverity,
): string {
  return severity === "critical"
    ? "admin-source-health-attention admin-source-health-attention--critical"
    : "admin-source-health-attention admin-source-health-attention--warning";
}

export function buildVisibleSourceHealthRows(
  sources: SourceHealthOverviewRow[],
  filters: SourceHealthOverviewFilters,
): SourceHealthOverviewRow[] {
  return sortSourceHealthRows(filterSourceHealthRows(sources, filters));
}

export function countFilteredSourceHealthRows(
  sources: SourceHealthOverviewRow[],
  filters: SourceHealthOverviewFilters,
): number {
  return filterSourceHealthRows(sources, filters).length;
}

export function healthStatusFilterOptions(): Array<{
  value: SourceHealthStatus | "all";
  label: string;
}> {
  return [
    { value: "all", label: "All statuses" },
    { value: "healthy", label: "Healthy" },
    { value: "stale", label: "Stale" },
    { value: "failing", label: "Failing" },
    { value: "never_run", label: "Never ingested" },
    { value: "running", label: "Running" },
    { value: "disabled", label: "Disabled" },
  ];
}
