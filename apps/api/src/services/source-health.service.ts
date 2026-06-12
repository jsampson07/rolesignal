import type {
  DeriveSourceHealthInput,
  SourceHealthSummary,
  SourceRunSnapshot,
} from "../types/source-health.types.js";

export const DEFAULT_SCHEDULER_INTERVAL_MS = 3_600_000;
export const STALE_THRESHOLD_MULTIPLIER = 2;
export const MIN_STALE_THRESHOLD_MS = 2 * 60 * 60 * 1000;
export const MAX_FAILURE_MESSAGE_LENGTH = 200;

const RUNNING_STATUSES = new Set(["running", "in_progress"]);
const FAILED_STATUSES = new Set(["failed", "failure"]);
const SUCCESS_STATUSES = new Set(["success", "succeeded"]);

function normalizeStatus(status: string): string {
  return status.trim().toLowerCase();
}

export function isRunningStatus(status: string): boolean {
  return RUNNING_STATUSES.has(normalizeStatus(status));
}

export function isFailedStatus(status: string): boolean {
  return FAILED_STATUSES.has(normalizeStatus(status));
}

export function isSuccessStatus(status: string): boolean {
  return SUCCESS_STATUSES.has(normalizeStatus(status));
}

export function resolveStaleThresholdMs(
  env: Record<string, string | undefined> = process.env,
): number {
  const explicit = env.SOURCE_STALE_THRESHOLD_MS?.trim();
  if (explicit !== undefined && explicit.length > 0) {
    const parsed = Number(explicit);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  const intervalRaw = env.INGESTION_SCHEDULER_INTERVAL_MS?.trim();
  let intervalMs = DEFAULT_SCHEDULER_INTERVAL_MS;
  if (intervalRaw !== undefined && intervalRaw.length > 0) {
    const parsed = Number(intervalRaw);
    if (Number.isFinite(parsed) && parsed > 0) {
      intervalMs = parsed;
    }
  }

  return Math.max(MIN_STALE_THRESHOLD_MS, intervalMs * STALE_THRESHOLD_MULTIPLIER);
}

export function sanitizeFailureMessage(message: string | null | undefined): string | null {
  if (message === null || message === undefined) {
    return null;
  }

  const collapsed = message.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return null;
  }

  if (collapsed.length <= MAX_FAILURE_MESSAGE_LENGTH) {
    return collapsed;
  }

  return `${collapsed.slice(0, MAX_FAILURE_MESSAGE_LENGTH - 1)}…`;
}

function runTimestamp(run: SourceRunSnapshot): Date {
  return run.finishedAt ?? run.startedAt;
}

function computeStaleAfter(
  lastSuccessfulRunAt: Date | null,
  staleThresholdMs: number,
): Date | null {
  if (lastSuccessfulRunAt === null) {
    return null;
  }

  return new Date(lastSuccessfulRunAt.getTime() + staleThresholdMs);
}

function computeIsStale(
  enabled: boolean,
  lastSuccessfulRunAt: Date | null,
  staleAfter: Date | null,
  now: Date,
): boolean {
  if (!enabled || lastSuccessfulRunAt === null || staleAfter === null) {
    return false;
  }

  return now.getTime() > staleAfter.getTime();
}

function isFailing(input: {
  lastSuccessfulRunAt: Date | null;
  latestRun: SourceRunSnapshot;
  latestFailedRun: SourceRunSnapshot | null;
}): boolean {
  if (!isFailedStatus(input.latestRun.status)) {
    return false;
  }

  if (input.lastSuccessfulRunAt === null) {
    return true;
  }

  if (input.latestFailedRun === null) {
    return false;
  }

  const failureAt = runTimestamp(input.latestFailedRun);
  return failureAt.getTime() > input.lastSuccessfulRunAt.getTime();
}

function buildHealthLabel(
  healthStatus: SourceHealthSummary["healthStatus"],
): string {
  switch (healthStatus) {
    case "disabled":
      return "Disabled";
    case "never_run":
      return "Never ingested";
    case "running":
      return "Ingestion running";
    case "failing":
      return "Ingestion failing";
    case "stale":
      return "Stale data";
    case "healthy":
      return "Healthy";
  }
}

export function deriveSourceHealth(input: DeriveSourceHealthInput): SourceHealthSummary {
  const staleAfter = computeStaleAfter(input.lastSuccessfulRunAt, input.staleThresholdMs);
  const isStale = computeIsStale(
    input.enabled,
    input.lastSuccessfulRunAt,
    staleAfter,
    input.now,
  );

  const lastRunAt = input.latestRun?.startedAt ?? null;
  const lastRunStatus = input.latestRun?.status ?? null;
  const lastFailureAt = input.latestFailedRun
    ? runTimestamp(input.latestFailedRun)
    : null;
  const lastFailureMessage = sanitizeFailureMessage(
    input.latestFailedRun?.errorMessage,
  );

  let healthStatus: SourceHealthSummary["healthStatus"];

  if (!input.enabled) {
    healthStatus = "disabled";
  } else if (input.latestRun === null) {
    healthStatus = "never_run";
  } else if (isRunningStatus(input.latestRun.status)) {
    healthStatus = "running";
  } else if (
    isFailing({
      lastSuccessfulRunAt: input.lastSuccessfulRunAt,
      latestRun: input.latestRun,
      latestFailedRun: input.latestFailedRun,
    })
  ) {
    healthStatus = "failing";
  } else if (isStale) {
    healthStatus = "stale";
  } else {
    healthStatus = "healthy";
  }

  return {
    healthStatus,
    healthLabel: buildHealthLabel(healthStatus),
    lastRunAt,
    lastRunStatus,
    lastFailureAt,
    lastFailureMessage,
    isStale,
    staleAfter,
  };
}

export function deriveSourceHealthForSource(
  source: {
    enabled: boolean;
    lastSuccessfulRunAt: Date | null;
  },
  snapshots: {
    latestRun: SourceRunSnapshot | null;
    latestFailedRun: SourceRunSnapshot | null;
  },
  options?: {
    now?: Date;
    staleThresholdMs?: number;
  },
): SourceHealthSummary {
  return deriveSourceHealth({
    enabled: source.enabled,
    lastSuccessfulRunAt: source.lastSuccessfulRunAt,
    latestRun: snapshots.latestRun,
    latestFailedRun: snapshots.latestFailedRun,
    now: options?.now ?? new Date(),
    staleThresholdMs: options?.staleThresholdMs ?? resolveStaleThresholdMs(),
  });
}
