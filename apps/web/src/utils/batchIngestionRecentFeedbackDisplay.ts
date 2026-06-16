import type {
  RecentBatchIngestionFailure,
  RecentBatchIngestionQueuedSource,
} from "../types/ingestion.js";

export const QUEUED_INGESTION_HEADING = "Queued ingestion jobs";
export const QUEUED_INGESTION_HELPER =
  "Worker jobs were queued. Ingestion runs will appear after the worker starts each source.";
export const FAILED_INGESTION_HEADING = "Failed enqueue attempts";

export function formatRecentQueuedIngestionReceipt(
  source: RecentBatchIngestionQueuedSource,
): string {
  const label = source.displayName?.trim() || source.externalId;
  return `${source.companyName} · ${source.provider} · ${label} · job ${source.jobId}`;
}

export function formatRecentFailedIngestionReceipt(
  failure: RecentBatchIngestionFailure,
): string {
  const companyLabel = failure.companyName?.trim() || failure.externalId || "Unknown company";
  const providerLabel = failure.provider ?? "Unknown provider";
  const sourceLabel = failure.displayName?.trim() || failure.externalId || failure.companySourceId;

  return `${companyLabel} · ${providerLabel} · ${sourceLabel}`;
}

export function formatBatchIngestionSummary(summary: {
  queued: number;
  failed: number;
  created?: number;
  reused?: number;
}): string {
  const parts: string[] = [];
  parts.push(`${summary.queued} queued`);
  if (summary.failed > 0) {
    parts.push(`${summary.failed} failed`);
  }
  return parts.join(", ");
}
