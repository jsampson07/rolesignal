import { describe, expect, it } from "vitest";

import type { SourceRunSnapshot } from "../../types/source-health.types.js";
import {
  DEFAULT_SCHEDULER_INTERVAL_MS,
  MIN_STALE_THRESHOLD_MS,
  STALE_THRESHOLD_MULTIPLIER,
  deriveSourceHealth,
  resolveStaleThresholdMs,
  sanitizeFailureMessage,
} from "../source-health.service.js";

const STALE_THRESHOLD_MS = 7_200_000;
const now = new Date("2026-06-10T12:00:00.000Z");

function run(
  overrides: Partial<SourceRunSnapshot> & Pick<SourceRunSnapshot, "status">,
): SourceRunSnapshot {
  return {
    startedAt: new Date("2026-06-10T11:00:00.000Z"),
    finishedAt: new Date("2026-06-10T11:05:00.000Z"),
    errorMessage: null,
    ...overrides,
  };
}

describe("resolveStaleThresholdMs", () => {
  it("uses SOURCE_STALE_THRESHOLD_MS when set", () => {
    expect(
      resolveStaleThresholdMs({
        SOURCE_STALE_THRESHOLD_MS: "900000",
        INGESTION_SCHEDULER_INTERVAL_MS: "3600000",
      }),
    ).toBe(900_000);
  });

  it("derives default from scheduler interval with a floor", () => {
    expect(
      resolveStaleThresholdMs({
        INGESTION_SCHEDULER_INTERVAL_MS: String(DEFAULT_SCHEDULER_INTERVAL_MS),
      }),
    ).toBe(Math.max(MIN_STALE_THRESHOLD_MS, DEFAULT_SCHEDULER_INTERVAL_MS * STALE_THRESHOLD_MULTIPLIER));

    expect(
      resolveStaleThresholdMs({
        INGESTION_SCHEDULER_INTERVAL_MS: "60000",
      }),
    ).toBe(MIN_STALE_THRESHOLD_MS);
  });

  it("ignores invalid explicit values and falls back to derived default", () => {
    expect(
      resolveStaleThresholdMs({
        SOURCE_STALE_THRESHOLD_MS: "not-a-number",
      }),
    ).toBe(Math.max(MIN_STALE_THRESHOLD_MS, DEFAULT_SCHEDULER_INTERVAL_MS * STALE_THRESHOLD_MULTIPLIER));
  });
});

describe("sanitizeFailureMessage", () => {
  it("truncates long messages and collapses whitespace", () => {
    const message = "  line one\nline two  ".repeat(20);
    const sanitized = sanitizeFailureMessage(message);

    expect(sanitized).not.toBeNull();
    expect(sanitized!.length).toBeLessThanOrEqual(200);
    expect(sanitized).not.toContain("\n");
  });

  it("returns null for empty messages", () => {
    expect(sanitizeFailureMessage("   ")).toBeNull();
    expect(sanitizeFailureMessage(null)).toBeNull();
  });
});

describe("deriveSourceHealth", () => {
  it("returns disabled for disabled sources regardless of failures or staleness", () => {
    const result = deriveSourceHealth({
      enabled: false,
      lastSuccessfulRunAt: new Date("2026-06-01T00:00:00.000Z"),
      latestRun: run({
        status: "failed",
        errorMessage: "Connector failed",
      }),
      latestFailedRun: run({
        status: "failed",
        errorMessage: "Connector failed",
      }),
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("disabled");
    expect(result.healthLabel).toBe("Disabled");
    expect(result.isStale).toBe(false);
  });

  it("returns never_run when enabled and there are no runs", () => {
    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: null,
      latestRun: null,
      latestFailedRun: null,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("never_run");
    expect(result.isStale).toBe(false);
    expect(result.staleAfter).toBeNull();
  });

  it("returns running when the latest run is in progress", () => {
    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: new Date("2026-06-10T10:00:00.000Z"),
      latestRun: run({
        status: "running",
        finishedAt: null,
      }),
      latestFailedRun: null,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("running");
    expect(result.lastRunStatus).toBe("running");
  });

  it("returns failing when the latest run failed and there was never a success", () => {
    const failedRun = run({
      status: "failed",
      errorMessage: "HTTP 404 board not found",
    });

    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: null,
      latestRun: failedRun,
      latestFailedRun: failedRun,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("failing");
    expect(result.lastFailureMessage).toBe("HTTP 404 board not found");
  });

  it("returns failing when failure is newer than the last success", () => {
    const lastSuccess = new Date("2026-06-10T10:00:00.000Z");
    const failedRun = run({
      status: "failed",
      startedAt: new Date("2026-06-10T11:30:00.000Z"),
      finishedAt: new Date("2026-06-10T11:31:00.000Z"),
      errorMessage: "HTTP 503",
    });

    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: lastSuccess,
      latestRun: failedRun,
      latestFailedRun: failedRun,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("failing");
  });

  it("returns healthy when success is newer than the latest failure", () => {
    const lastSuccess = new Date("2026-06-10T11:45:00.000Z");
    const failedRun = run({
      status: "failed",
      startedAt: new Date("2026-06-10T10:00:00.000Z"),
      finishedAt: new Date("2026-06-10T10:05:00.000Z"),
      errorMessage: "Old failure",
    });
    const successRun = run({
      status: "success",
      startedAt: new Date("2026-06-10T11:40:00.000Z"),
      finishedAt: lastSuccess,
    });

    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: lastSuccess,
      latestRun: successRun,
      latestFailedRun: failedRun,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("healthy");
  });

  it("returns stale when last success is older than the threshold", () => {
    const lastSuccess = new Date("2026-06-10T00:00:00.000Z");
    const successRun = run({
      status: "success",
      startedAt: lastSuccess,
      finishedAt: lastSuccess,
    });

    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: lastSuccess,
      latestRun: successRun,
      latestFailedRun: null,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("stale");
    expect(result.isStale).toBe(true);
    expect(result.staleAfter).toEqual(new Date(lastSuccess.getTime() + STALE_THRESHOLD_MS));
  });

  it("prefers failing over stale when both apply", () => {
    const lastSuccess = new Date("2026-06-10T00:00:00.000Z");
    const failedRun = run({
      status: "failed",
      startedAt: new Date("2026-06-10T11:30:00.000Z"),
      finishedAt: new Date("2026-06-10T11:31:00.000Z"),
      errorMessage: "Recent failure",
    });

    const result = deriveSourceHealth({
      enabled: true,
      lastSuccessfulRunAt: lastSuccess,
      latestRun: failedRun,
      latestFailedRun: failedRun,
      now,
      staleThresholdMs: STALE_THRESHOLD_MS,
    });

    expect(result.healthStatus).toBe("failing");
    expect(result.isStale).toBe(true);
  });
});
