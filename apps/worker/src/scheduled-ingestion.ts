import { companySourceRepository } from "@rolesignal/api/repositories";
import {
  INGEST_COMPANY_SOURCE_JOB_NAME,
  createIngestionQueue,
  type IngestCompanySourceJobData,
} from "@rolesignal/ingestion-queue";
import type { Queue } from "bullmq";

export const DEFAULT_SCHEDULER_INTERVAL_MS = 3_600_000;
export const MIN_SCHEDULER_INTERVAL_MS = 60_000;
export const SCHEDULED_TRIGGERED_BY = "scheduled";

export type IngestionSchedulerConfig = {
  enabled: boolean;
  intervalMs: number;
};

export type ScheduledIngestionTickResult = {
  enqueued: number;
  errors: number;
  skipped: number;
};

export type ScheduledIngestionDeps = {
  listEnabledCompanySources: () => Promise<Array<{ id: string }>>;
  enqueueCompanySource: (companySourceId: string) => Promise<void>;
  log: (...args: unknown[]) => void;
};

export type ScheduledIngestionHandle = {
  stop: () => Promise<void>;
};

type LogFn = (...args: unknown[]) => void;

export function parseIngestionSchedulerConfig(
  env: Record<string, string | undefined>,
  log: LogFn = console.warn,
): IngestionSchedulerConfig {
  const enabled =
    env.INGESTION_SCHEDULER_ENABLED?.trim().toLowerCase() === "true";

  const rawInterval = env.INGESTION_SCHEDULER_INTERVAL_MS?.trim();
  if (rawInterval === undefined || rawInterval.length === 0) {
    return { enabled, intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS };
  }

  const parsed = Number(rawInterval);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    log(
      `[scheduler] invalid INGESTION_SCHEDULER_INTERVAL_MS="${rawInterval}"; using default ${DEFAULT_SCHEDULER_INTERVAL_MS}ms`,
    );
    return { enabled, intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS };
  }

  if (parsed < MIN_SCHEDULER_INTERVAL_MS) {
    log(
      `[scheduler] INGESTION_SCHEDULER_INTERVAL_MS=${parsed} is below minimum ${MIN_SCHEDULER_INTERVAL_MS}ms; using default ${DEFAULT_SCHEDULER_INTERVAL_MS}ms`,
    );
    return { enabled, intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS };
  }

  return { enabled, intervalMs: Math.floor(parsed) };
}

export function createInFlightGuard(log: LogFn = console.log) {
  let inFlight = false;

  return {
    isInFlight(): boolean {
      return inFlight;
    },

    async run<T>(fn: () => Promise<T>): Promise<T | undefined> {
      if (inFlight) {
        log("[scheduler] skipping tick; previous tick still running");
        return undefined;
      }

      inFlight = true;
      try {
        return await fn();
      } finally {
        inFlight = false;
      }
    },
  };
}

export async function runScheduledIngestionTick(
  deps: ScheduledIngestionDeps,
): Promise<ScheduledIngestionTickResult> {
  const sources = await deps.listEnabledCompanySources();

  if (sources.length === 0) {
    deps.log("[scheduler] no enabled company sources to enqueue");
    return { enqueued: 0, errors: 0, skipped: 0 };
  }

  let enqueued = 0;
  let errors = 0;

  for (const source of sources) {
    try {
      await deps.enqueueCompanySource(source.id);
      enqueued += 1;
    } catch (error) {
      errors += 1;
      deps.log(
        `[scheduler] failed to enqueue companySourceId=${source.id}:`,
        error,
      );
    }
  }

  deps.log(
    `[scheduler] tick complete enqueued=${enqueued} errors=${errors} total=${sources.length}`,
  );

  return { enqueued, errors, skipped: 0 };
}

function createDefaultDeps(
  queue: Queue<IngestCompanySourceJobData>,
  log: LogFn,
): ScheduledIngestionDeps {
  return {
    listEnabledCompanySources: () =>
      companySourceRepository.listEnabledCompanySources(),
    enqueueCompanySource: async (companySourceId) => {
      await queue.add(INGEST_COMPANY_SOURCE_JOB_NAME, {
        companySourceId,
        triggeredBy: SCHEDULED_TRIGGERED_BY,
      });
    },
    log,
  };
}

export type StartScheduledIngestionOptions = {
  redisUrl: string;
  config: IngestionSchedulerConfig;
  log?: LogFn;
  setIntervalFn?: (callback: () => void, delay: number) => ReturnType<typeof setInterval>;
  clearIntervalFn?: (intervalId: ReturnType<typeof setInterval>) => void;
  createQueue?: (redisUrl: string) => Queue<IngestCompanySourceJobData>;
  createDeps?: (
    queue: Queue<IngestCompanySourceJobData>,
    log: LogFn,
  ) => ScheduledIngestionDeps;
};

export function startScheduledIngestion(
  options: StartScheduledIngestionOptions,
): ScheduledIngestionHandle {
  const log = options.log ?? console.log;
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;
  const createQueue = options.createQueue ?? createIngestionQueue;
  const createDeps = options.createDeps ?? createDefaultDeps;

  const queue = createQueue(options.redisUrl);
  const inFlightGuard = createInFlightGuard(log);
  const deps = createDeps(queue, log);

  const runTick = async (): Promise<void> => {
    await inFlightGuard.run(async () => {
      await runScheduledIngestionTick(deps);
    });
  };

  log(
    `[scheduler] starting scheduled ingestion (interval=${options.config.intervalMs}ms)`,
  );

  void runTick();

  const intervalId = setIntervalFn(() => {
    void runTick();
  }, options.config.intervalMs);

  return {
    async stop(): Promise<void> {
      clearIntervalFn(intervalId);
      await queue.close();
      log("[scheduler] stopped scheduled ingestion");
    },
  };
}
