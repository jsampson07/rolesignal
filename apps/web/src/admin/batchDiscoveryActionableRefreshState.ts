import type { DiscoveredCompanySourceResponse } from "../types/source-discovery.js";
import type { SourceDiscoveryBatchRun } from "../types/source-discovery-batch.js";
import { SOURCE_DISCOVERY_RUN_STATUS_COMPLETED } from "../types/source-discovery-batch.js";
import { deriveNewlySurfacedDiscoveryIds } from "./bulkConvertAdminState.js";

export const ACTIONABLE_REFRESH_POLL_INTERVAL_MS = 2000;
export const ACTIONABLE_REFRESH_POLL_MAX_MS = 30_000;

export type ActionableDiscoverySnapshot = {
  id: string;
  updatedAt: string;
};

export function toActionableDiscoverySnapshots(
  discoveries: readonly DiscoveredCompanySourceResponse[],
): ActionableDiscoverySnapshot[] {
  return discoveries.map((discovery) => ({
    id: discovery.id,
    updatedAt: discovery.updatedAt,
  }));
}

export function batchDiscoveryExpectedCandidateChanges(run: SourceDiscoveryBatchRun): boolean {
  return run.candidatesCreated + run.candidatesUpdated > 0;
}

export function hasActionableDiscoveriesChanged(
  before: readonly ActionableDiscoverySnapshot[],
  after: readonly ActionableDiscoverySnapshot[],
): boolean {
  if (before.length !== after.length) {
    return true;
  }

  const beforeById = new Map(before.map((discovery) => [discovery.id, discovery.updatedAt]));

  for (const discovery of after) {
    const beforeUpdatedAt = beforeById.get(discovery.id);
    if (beforeUpdatedAt === undefined) {
      return true;
    }

    if (beforeUpdatedAt !== discovery.updatedAt) {
      return true;
    }
  }

  return false;
}

export function shouldStopActionableRefreshPoll(options: {
  run: SourceDiscoveryBatchRun;
  beforeSnapshot: readonly ActionableDiscoverySnapshot[];
  afterDiscoveries: readonly ActionableDiscoverySnapshot[];
  startedAtMs: number;
  nowMs: number;
}): { stop: boolean; timedOut: boolean } {
  if (options.nowMs - options.startedAtMs >= ACTIONABLE_REFRESH_POLL_MAX_MS) {
    return { stop: true, timedOut: true };
  }

  if (!batchDiscoveryExpectedCandidateChanges(options.run)) {
    return { stop: true, timedOut: false };
  }

  if (
    hasActionableDiscoveriesChanged(options.beforeSnapshot, options.afterDiscoveries)
  ) {
    return { stop: true, timedOut: false };
  }

  return { stop: false, timedOut: false };
}

export function shouldPollActionableDiscoveriesAfterFetch(
  run: SourceDiscoveryBatchRun,
): boolean {
  if (run.status !== SOURCE_DISCOVERY_RUN_STATUS_COMPLETED) {
    return false;
  }

  return batchDiscoveryExpectedCandidateChanges(run);
}

export function deriveNewlySurfacedDiscoveryIdsFromRefresh(
  beforeDiscoveryIds: readonly string[],
  afterDiscoveries: readonly DiscoveredCompanySourceResponse[],
): string[] {
  return deriveNewlySurfacedDiscoveryIds(
    beforeDiscoveryIds,
    afterDiscoveries.map((discovery) => discovery.id),
  );
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export type RunTerminalBatchActionableDiscoveryRefreshOptions = {
  run: SourceDiscoveryBatchRun;
  beforeDiscoveries: readonly DiscoveredCompanySourceResponse[];
  fetchActionable: () => Promise<DiscoveredCompanySourceResponse[]>;
  onDiscoveries: (discoveries: DiscoveredCompanySourceResponse[]) => void;
  onError: (error: unknown) => void;
  sleepFn?: (ms: number) => Promise<void>;
  nowFn?: () => number;
};

export async function runTerminalBatchActionableDiscoveryRefresh(
  options: RunTerminalBatchActionableDiscoveryRefreshOptions,
): Promise<{ timedOut: boolean }> {
  const sleepFn = options.sleepFn ?? sleep;
  const nowFn = options.nowFn ?? (() => Date.now());
  const beforeSnapshot = toActionableDiscoverySnapshots(options.beforeDiscoveries);
  const startedAtMs = nowFn();
  let timedOut = false;

  while (true) {
    let discoveries: DiscoveredCompanySourceResponse[];

    try {
      discoveries = await options.fetchActionable();
    } catch (error) {
      options.onError(error);
      return { timedOut: false };
    }

    options.onDiscoveries(discoveries);

    const stopResult = shouldStopActionableRefreshPoll({
      run: options.run,
      beforeSnapshot,
      afterDiscoveries: toActionableDiscoverySnapshots(discoveries),
      startedAtMs,
      nowMs: nowFn(),
    });

    if (stopResult.stop) {
      timedOut = stopResult.timedOut;
      break;
    }

    if (!shouldPollActionableDiscoveriesAfterFetch(options.run)) {
      break;
    }

    await sleepFn(ACTIONABLE_REFRESH_POLL_INTERVAL_MS);
  }

  return { timedOut };
}
