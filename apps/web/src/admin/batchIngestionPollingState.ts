import type { IngestionSourceListItem } from "../types/ingestion.js";
import { isTerminalIngestionRunStatus } from "../utils/ingestionRunStatus.js";

export const BATCH_INGESTION_POLL_INTERVAL_MS = 2000;
export const BATCH_INGESTION_POLL_MIN_DURATION_MS = 15 * 60_000;
export const BATCH_INGESTION_POLL_MAX_DURATION_MS = 30 * 60_000;
export const BATCH_INGESTION_POLL_PER_SOURCE_MS = 3 * 60_000;

export type BatchIngestionPollTarget = {
  sourceId: string;
  baselineLastRunAt: string | null;
  baselineLastRunStatus: string | null;
};

export function computeBatchIngestionPollMaxDurationMs(queuedSourceCount: number): number {
  if (queuedSourceCount <= 0) {
    return BATCH_INGESTION_POLL_MIN_DURATION_MS;
  }

  const dynamicDuration =
    BATCH_INGESTION_POLL_MIN_DURATION_MS +
    queuedSourceCount * BATCH_INGESTION_POLL_PER_SOURCE_MS;

  return Math.min(BATCH_INGESTION_POLL_MAX_DURATION_MS, dynamicDuration);
}

export function buildBatchIngestionPollTargets(
  sources: IngestionSourceListItem[],
  queuedSourceIds: string[],
): BatchIngestionPollTarget[] {
  const sourcesById = new Map(sources.map((source) => [source.id, source]));

  return queuedSourceIds.flatMap((sourceId) => {
    const source = sourcesById.get(sourceId);
    if (source === undefined) {
      return [];
    }

    return [
      {
        sourceId,
        baselineLastRunAt: source.lastRunAt,
        baselineLastRunStatus: source.lastRunStatus,
      },
    ];
  });
}

export function hasBatchIngestionRunAdvanced(
  source: IngestionSourceListItem,
  target: BatchIngestionPollTarget,
): boolean {
  return source.lastRunAt !== target.baselineLastRunAt;
}

export function isBatchIngestionPollTargetComplete(
  source: IngestionSourceListItem,
  target: BatchIngestionPollTarget,
): boolean {
  if (!hasBatchIngestionRunAdvanced(source, target)) {
    return false;
  }

  if (source.lastRunStatus === null) {
    return false;
  }

  return isTerminalIngestionRunStatus(source.lastRunStatus);
}

export function areAllBatchIngestionPollTargetsComplete(
  targets: BatchIngestionPollTarget[],
  sourcesById: ReadonlyMap<string, IngestionSourceListItem>,
): boolean {
  if (targets.length === 0) {
    return true;
  }

  return targets.every((target) => {
    const source = sourcesById.get(target.sourceId);
    if (source === undefined) {
      return false;
    }

    return isBatchIngestionPollTargetComplete(source, target);
  });
}

export function mergePolledIngestionSources(
  currentSources: IngestionSourceListItem[],
  fetchedSources: IngestionSourceListItem[],
  pollSourceIds: readonly string[],
): IngestionSourceListItem[] {
  if (pollSourceIds.length === 0) {
    return currentSources;
  }

  const pollSourceIdSet = new Set(pollSourceIds);
  const fetchedById = new Map(fetchedSources.map((source) => [source.id, source]));
  const currentById = new Map(currentSources.map((source) => [source.id, source]));
  const mergedIds = new Set<string>();

  const mergedCurrent = currentSources.map((source) => {
    if (!pollSourceIdSet.has(source.id)) {
      return source;
    }

    const updated = fetchedById.get(source.id);
    if (updated === undefined) {
      return source;
    }

    mergedIds.add(source.id);
    return updated;
  });

  const appended = fetchedSources.filter(
    (source) => pollSourceIdSet.has(source.id) && !mergedIds.has(source.id) && !currentById.has(source.id),
  );

  if (appended.length === 0) {
    return mergedCurrent;
  }

  return [...mergedCurrent, ...appended];
}
