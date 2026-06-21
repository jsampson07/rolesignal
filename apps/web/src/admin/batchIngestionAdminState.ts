import type { SourceHealthStatus } from "../types/company-source.js";
import type {
  BatchIngestionRowResult,
  BatchIngestionSummary,
  IngestionSourceListItem,
  RecentBatchIngestionFailure,
  RecentBatchIngestionFeedback,
  RecentBatchIngestionQueuedSource,
} from "../types/ingestion.js";
import { healthStatusFilterOptions } from "./sourceHealthOverviewState.js";

export type BatchIngestionFeedbackState = {
  summary: BatchIngestionSummary | null;
  rowResults: Record<string, BatchIngestionRowResult>;
  requestErrorMessage: string | null;
  recentBatchIngestionFeedback: RecentBatchIngestionFeedback | null;
};

export function createEmptyBatchIngestionFeedback(): BatchIngestionFeedbackState {
  return {
    summary: null,
    rowResults: {},
    requestErrorMessage: null,
    recentBatchIngestionFeedback: null,
  };
}

function resolveSourceLabel(result: BatchIngestionRowResult): string {
  const displayName = result.displayName?.trim();
  if (displayName !== undefined && displayName.length > 0) {
    return displayName;
  }

  return result.externalId ?? result.companySourceId;
}

export function buildRecentBatchIngestionFeedback(
  results: BatchIngestionRowResult[],
): RecentBatchIngestionFeedback {
  const queued: RecentBatchIngestionQueuedSource[] = [];
  const failed: RecentBatchIngestionFailure[] = [];

  for (const result of results) {
    if (result.status === "queued") {
      queued.push({
        companySourceId: result.companySourceId,
        companyId: result.companyId,
        companyName: result.companyName,
        provider: result.provider,
        externalId: result.externalId,
        displayName: result.displayName,
        jobId: result.jobId,
      });
      continue;
    }

    failed.push({
      companySourceId: result.companySourceId,
      companyName: result.companyName ?? null,
      provider: result.provider ?? null,
      externalId: result.externalId ?? null,
      displayName: result.displayName ?? null,
      error: result.error,
    });
  }

  return { queued, failed };
}

export function formatBatchIngestionSourceReference(result: BatchIngestionRowResult): string {
  if (result.status === "queued") {
    return resolveSourceLabel(result);
  }

  return resolveSourceLabel(result);
}

export type BatchIngestionHealthFilter = SourceHealthStatus | "all";

export const DEFAULT_BATCH_INGESTION_HEALTH_FILTER: BatchIngestionHealthFilter = "all";

export function filterBatchIngestionSourcesByHealth(
  sources: IngestionSourceListItem[],
  healthFilter: BatchIngestionHealthFilter,
): IngestionSourceListItem[] {
  if (healthFilter === "all") {
    return sources;
  }

  return sources.filter((source) => source.healthStatus === healthFilter);
}

export function countBatchIngestionSourcesByHealth(
  sources: IngestionSourceListItem[],
): Record<SourceHealthStatus, number> {
  const counts: Record<SourceHealthStatus, number> = {
    healthy: 0,
    stale: 0,
    failing: 0,
    never_run: 0,
    running: 0,
    disabled: 0,
  };

  for (const source of sources) {
    counts[source.healthStatus] += 1;
  }

  return counts;
}

export function buildBatchIngestionHealthFilterOptions(
  sources: IngestionSourceListItem[],
): Array<{ value: BatchIngestionHealthFilter; label: string }> {
  const counts = countBatchIngestionSourcesByHealth(sources);

  return healthStatusFilterOptions().map((option) => {
    if (option.value === "all") {
      return {
        value: option.value,
        label: `${option.label} (${sources.length})`,
      };
    }

    return {
      value: option.value,
      label: `${option.label} (${counts[option.value]})`,
    };
  });
}

export function reconcileBatchIngestionSelection(
  selectedSourceIds: string[],
  visibleSources: IngestionSourceListItem[],
): string[] {
  const visibleSourceIds = new Set(visibleSources.map((source) => source.id));
  return selectedSourceIds.filter((sourceId) => visibleSourceIds.has(sourceId));
}

export function listSelectableEnabledBatchIngestionSourceIds(
  visibleSources: IngestionSourceListItem[],
): string[] {
  return visibleSources.filter((source) => source.enabled).map((source) => source.id);
}
