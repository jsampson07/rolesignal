import type {
  BatchIngestionRowResult,
  BatchIngestionSummary,
  RecentBatchIngestionFailure,
  RecentBatchIngestionFeedback,
  RecentBatchIngestionQueuedSource,
} from "../types/ingestion.js";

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
