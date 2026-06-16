import type { SourceDiscoveryBatchRun } from "../types/source-discovery-batch.js";
import {
  findActiveSourceDiscoveryBatchRun,
  isTerminalSourceDiscoveryBatchRunStatus,
} from "../utils/sourceDiscoveryBatchRunDisplay.js";

export function pickBatchDiscoveryRunOnMount(
  runs: SourceDiscoveryBatchRun[],
): SourceDiscoveryBatchRun | null {
  return findActiveSourceDiscoveryBatchRun(runs);
}

export function resolveLatestCompletedBatchDiscoveryRun(
  batchDiscoveryRun: SourceDiscoveryBatchRun | null,
  dismissedBatchRunId: string | null,
): SourceDiscoveryBatchRun | null {
  if (batchDiscoveryRun === null) {
    return null;
  }

  if (!isTerminalSourceDiscoveryBatchRunStatus(batchDiscoveryRun.status)) {
    return null;
  }

  if (batchDiscoveryRun.id === dismissedBatchRunId) {
    return null;
  }

  return batchDiscoveryRun;
}

export function shouldClearTransientBatchDiscoveryCompletion(
  batchDiscoveryRun: SourceDiscoveryBatchRun | null,
): boolean {
  return (
    batchDiscoveryRun !== null &&
    isTerminalSourceDiscoveryBatchRunStatus(batchDiscoveryRun.status)
  );
}
