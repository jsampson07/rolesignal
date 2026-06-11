import {
  savedSearchRepository,
  savedSearchRunRepository,
} from "@rolesignal/api/repositories";
import { savedSearchService } from "@rolesignal/api/saved-searches";

import { createInFlightGuard } from "./scheduled-ingestion.js";

export const DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS = 3_600_000;
export const MIN_SAVED_SEARCH_CHECK_INTERVAL_MS = 60_000;

export type SavedSearchCheckSchedulerConfig = {
  enabled: boolean;
  intervalMs: number;
  cooldownMs: number;
};

export type ScheduledSavedSearchCheckTickResult = {
  checked: number;
  skipped: number;
  errors: number;
  total: number;
};

export type SavedSearchCheckCandidate = {
  id: string;
};

export type SavedSearchCheckRunSummary = {
  runId: string;
  matchCount: number;
  newMatchCount: number;
};

export type ScheduledSavedSearchCheckDeps = {
  listEligibleSavedSearches: () => Promise<SavedSearchCheckCandidate[]>;
  getLatestRunCheckedAt: (
    savedSearchId: string,
  ) => Promise<Date | null>;
  runSavedSearchCheck: (
    savedSearchId: string,
  ) => Promise<SavedSearchCheckRunSummary>;
  log: (...args: unknown[]) => void;
};

export type ScheduledSavedSearchCheckHandle = {
  stop: () => Promise<void>;
};

type LogFn = (...args: unknown[]) => void;

export function resolveSavedSearchCheckCooldownMs(
  intervalMs: number,
  rawCooldown: string | undefined,
  log: LogFn = console.warn,
): number {
  if (rawCooldown === undefined || rawCooldown.trim().length === 0) {
    return intervalMs;
  }

  const parsed = Number(rawCooldown.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    log(
      `[saved-search-scheduler] invalid SAVED_SEARCH_CHECK_COOLDOWN_MS="${rawCooldown}"; using interval ${intervalMs}ms`,
    );
    return intervalMs;
  }

  return Math.floor(parsed);
}

export function parseSavedSearchCheckSchedulerConfig(
  env: Record<string, string | undefined>,
  log: LogFn = console.warn,
): SavedSearchCheckSchedulerConfig {
  const enabled =
    env.SAVED_SEARCH_CHECK_SCHEDULER_ENABLED?.trim().toLowerCase() === "true";

  const rawInterval = env.SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS?.trim();
  let intervalMs = DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS;

  if (rawInterval !== undefined && rawInterval.length > 0) {
    const parsed = Number(rawInterval);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      log(
        `[saved-search-scheduler] invalid SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS="${rawInterval}"; using default ${DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS}ms`,
      );
    } else if (parsed < MIN_SAVED_SEARCH_CHECK_INTERVAL_MS) {
      log(
        `[saved-search-scheduler] SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS=${parsed} is below minimum ${MIN_SAVED_SEARCH_CHECK_INTERVAL_MS}ms; using default ${DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS}ms`,
      );
    } else {
      intervalMs = Math.floor(parsed);
    }
  }

  const cooldownMs = resolveSavedSearchCheckCooldownMs(
    intervalMs,
    env.SAVED_SEARCH_CHECK_COOLDOWN_MS,
    log,
  );

  return { enabled, intervalMs, cooldownMs };
}

export function isWithinSavedSearchCheckCooldown(
  latestCheckedAt: Date | null,
  cooldownMs: number,
  now: Date = new Date(),
): boolean {
  if (latestCheckedAt === null) {
    return false;
  }

  return now.getTime() - latestCheckedAt.getTime() < cooldownMs;
}

export function resolveLatestRunCheckedAt(run: {
  startedAt: Date;
  finishedAt: Date | null;
}): Date {
  return run.finishedAt ?? run.startedAt;
}

export async function runScheduledSavedSearchChecksTick(
  deps: ScheduledSavedSearchCheckDeps,
  options?: { cooldownMs?: number },
): Promise<ScheduledSavedSearchCheckTickResult> {
  const cooldownMs = options?.cooldownMs ?? 0;
  const savedSearches = await deps.listEligibleSavedSearches();

  if (savedSearches.length === 0) {
    deps.log("[saved-search-scheduler] no user-owned saved searches to check");
    return { checked: 0, skipped: 0, errors: 0, total: 0 };
  }

  let checked = 0;
  let skipped = 0;
  let errors = 0;

  for (const savedSearch of savedSearches) {
    try {
      if (cooldownMs > 0) {
        const latestCheckedAt = await deps.getLatestRunCheckedAt(savedSearch.id);
        if (isWithinSavedSearchCheckCooldown(latestCheckedAt, cooldownMs)) {
          skipped += 1;
          deps.log(
            `[saved-search-scheduler] skipping savedSearchId=${savedSearch.id}; checked recently`,
          );
          continue;
        }
      }

      const result = await deps.runSavedSearchCheck(savedSearch.id);
      checked += 1;
      deps.log(
        `[saved-search-scheduler] checked savedSearchId=${savedSearch.id} runId=${result.runId} matchCount=${result.matchCount} newMatchCount=${result.newMatchCount}`,
      );
    } catch (error) {
      errors += 1;
      deps.log(
        `[saved-search-scheduler] failed savedSearchId=${savedSearch.id}:`,
        error,
      );
    }
  }

  deps.log(
    `[saved-search-scheduler] tick complete checked=${checked} skipped=${skipped} errors=${errors} total=${savedSearches.length}`,
  );

  return {
    checked,
    skipped,
    errors,
    total: savedSearches.length,
  };
}

function createDefaultDeps(log: LogFn): ScheduledSavedSearchCheckDeps {
  return {
    listEligibleSavedSearches: async () => {
      const savedSearches = await savedSearchRepository.findAllForScheduledChecks();
      return savedSearches.map((savedSearch) => ({ id: savedSearch.id }));
    },
    getLatestRunCheckedAt: async (savedSearchId) => {
      const latestRun = await savedSearchRunRepository.findLatestBySavedSearchId(
        savedSearchId,
      );
      if (latestRun === null) {
        return null;
      }

      return resolveLatestRunCheckedAt(latestRun);
    },
    runSavedSearchCheck: async (savedSearchId) => {
      const result = await savedSearchService.runPersistentSavedSearchCheck(savedSearchId);
      return {
        runId: result.run.id,
        matchCount: result.run.matchCount,
        newMatchCount: result.run.newMatchCount,
      };
    },
    log,
  };
}

export type StartScheduledSavedSearchChecksOptions = {
  config: SavedSearchCheckSchedulerConfig;
  log?: LogFn;
  setIntervalFn?: (callback: () => void, delay: number) => ReturnType<typeof setInterval>;
  clearIntervalFn?: (intervalId: ReturnType<typeof setInterval>) => void;
  createDeps?: (log: LogFn) => ScheduledSavedSearchCheckDeps;
};

export function startScheduledSavedSearchChecks(
  options: StartScheduledSavedSearchChecksOptions,
): ScheduledSavedSearchCheckHandle {
  const log = options.log ?? console.log;
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;
  const createDeps = options.createDeps ?? createDefaultDeps;

  const inFlightGuard = createInFlightGuard(log);
  const deps = createDeps(log);

  const runTick = async (): Promise<void> => {
    await inFlightGuard.run(async () => {
      await runScheduledSavedSearchChecksTick(deps, {
        cooldownMs: options.config.cooldownMs,
      });
    });
  };

  log(
    `[saved-search-scheduler] starting scheduled saved-search checks (interval=${options.config.intervalMs}ms cooldown=${options.config.cooldownMs}ms)`,
  );

  void runTick();

  const intervalId = setIntervalFn(() => {
    void runTick();
  }, options.config.intervalMs);

  return {
    async stop(): Promise<void> {
      clearIntervalFn(intervalId);
      log("[saved-search-scheduler] stopped scheduled saved-search checks");
    },
  };
}

export type RunScheduledSavedSearchChecksOnceOptions = {
  config?: Pick<SavedSearchCheckSchedulerConfig, "cooldownMs">;
  log?: LogFn;
  createDeps?: (log: LogFn) => ScheduledSavedSearchCheckDeps;
};

export async function runScheduledSavedSearchChecksOnce(
  options: RunScheduledSavedSearchChecksOnceOptions = {},
): Promise<ScheduledSavedSearchCheckTickResult> {
  const log = options.log ?? console.log;
  const createDeps = options.createDeps ?? createDefaultDeps;
  const deps = createDeps(log);

  return runScheduledSavedSearchChecksTick(deps, {
    cooldownMs: options.config?.cooldownMs ?? 0,
  });
}
