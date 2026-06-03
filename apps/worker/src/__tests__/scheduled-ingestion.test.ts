import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SCHEDULER_INTERVAL_MS,
  MIN_SCHEDULER_INTERVAL_MS,
  SCHEDULED_TRIGGERED_BY,
  createInFlightGuard,
  parseIngestionSchedulerConfig,
  runScheduledIngestionTick,
  startScheduledIngestion,
} from "../scheduled-ingestion.js";

describe("parseIngestionSchedulerConfig", () => {
  it("is disabled by default", () => {
    expect(parseIngestionSchedulerConfig({})).toEqual({
      enabled: false,
      intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS,
    });
  });

  it("enables only when INGESTION_SCHEDULER_ENABLED is true", () => {
    expect(
      parseIngestionSchedulerConfig({ INGESTION_SCHEDULER_ENABLED: "true" }),
    ).toMatchObject({ enabled: true });

    expect(
      parseIngestionSchedulerConfig({ INGESTION_SCHEDULER_ENABLED: "TRUE" }),
    ).toMatchObject({ enabled: true });

    expect(
      parseIngestionSchedulerConfig({ INGESTION_SCHEDULER_ENABLED: "false" }),
    ).toMatchObject({ enabled: false });

    expect(
      parseIngestionSchedulerConfig({ INGESTION_SCHEDULER_ENABLED: "1" }),
    ).toMatchObject({ enabled: false });
  });

  it("uses the configured interval when valid", () => {
    expect(
      parseIngestionSchedulerConfig({
        INGESTION_SCHEDULER_INTERVAL_MS: "120000",
      }),
    ).toMatchObject({ intervalMs: 120_000 });
  });

  it("falls back to default with a warning for invalid intervals", () => {
    const warn = vi.fn();

    expect(
      parseIngestionSchedulerConfig(
        { INGESTION_SCHEDULER_INTERVAL_MS: "not-a-number" },
        warn,
      ),
    ).toMatchObject({ intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS });
    expect(warn).toHaveBeenCalledOnce();

    warn.mockReset();
    expect(
      parseIngestionSchedulerConfig({ INGESTION_SCHEDULER_INTERVAL_MS: "0" }, warn),
    ).toMatchObject({ intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS });
    expect(warn).toHaveBeenCalledOnce();
  });

  it("falls back to default with a warning when below the minimum interval", () => {
    const warn = vi.fn();

    expect(
      parseIngestionSchedulerConfig(
        { INGESTION_SCHEDULER_INTERVAL_MS: String(MIN_SCHEDULER_INTERVAL_MS - 1) },
        warn,
      ),
    ).toMatchObject({ intervalMs: DEFAULT_SCHEDULER_INTERVAL_MS });
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe("createInFlightGuard", () => {
  it("skips overlapping runs while a tick is in flight", async () => {
    const log = vi.fn();
    const guard = createInFlightGuard(log);
    let releaseFirst: (() => void) | undefined;
    const firstStarted = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const firstRun = guard.run(async () => {
      await firstStarted;
    });
    expect(guard.isInFlight()).toBe(true);

    const secondRun = await guard.run(async () => {
      throw new Error("should not run");
    });

    expect(secondRun).toBeUndefined();
    expect(log).toHaveBeenCalledWith(
      "[scheduler] skipping tick; previous tick still running",
    );

    releaseFirst?.();
    await firstRun;
    expect(guard.isInFlight()).toBe(false);
  });
});

describe("runScheduledIngestionTick", () => {
  const log = vi.fn();

  beforeEach(() => {
    log.mockReset();
  });

  it("enqueues all enabled company sources with scheduled triggeredBy", async () => {
    const enqueueCompanySource = vi.fn().mockResolvedValue(undefined);

    const result = await runScheduledIngestionTick({
      listEnabledCompanySources: vi.fn().mockResolvedValue([
        { id: "src_1" },
        { id: "src_2" },
      ]),
      enqueueCompanySource,
      log,
    });

    expect(result).toEqual({ enqueued: 2, errors: 0, skipped: 0 });
    expect(enqueueCompanySource).toHaveBeenNthCalledWith(1, "src_1");
    expect(enqueueCompanySource).toHaveBeenNthCalledWith(2, "src_2");
  });

  it("does nothing when there are no enabled sources", async () => {
    const enqueueCompanySource = vi.fn();

    const result = await runScheduledIngestionTick({
      listEnabledCompanySources: vi.fn().mockResolvedValue([]),
      enqueueCompanySource,
      log,
    });

    expect(result).toEqual({ enqueued: 0, errors: 0, skipped: 0 });
    expect(enqueueCompanySource).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      "[scheduler] no enabled company sources to enqueue",
    );
  });

  it("continues enqueueing after individual failures", async () => {
    const enqueueCompanySource = vi
      .fn()
      .mockRejectedValueOnce(new Error("redis unavailable"))
      .mockResolvedValueOnce(undefined);

    const result = await runScheduledIngestionTick({
      listEnabledCompanySources: vi.fn().mockResolvedValue([
        { id: "src_bad" },
        { id: "src_ok" },
      ]),
      enqueueCompanySource,
      log,
    });

    expect(result).toEqual({ enqueued: 1, errors: 1, skipped: 0 });
    expect(enqueueCompanySource).toHaveBeenCalledTimes(2);
  });
});

describe("startScheduledIngestion", () => {
  it("runs an initial tick, clears the interval, and closes the queue on stop", async () => {
    const queueClose = vi.fn().mockResolvedValue(undefined);
    const queueAdd = vi.fn().mockResolvedValue({ id: "job_1" });
    const listEnabledCompanySources = vi
      .fn()
      .mockResolvedValue([{ id: "src_1" }]);
    const log = vi.fn();
    const clearIntervalFn = vi.fn();
    const setIntervalFn = vi.fn(() => 42 as unknown as NodeJS.Timeout);

    const handle = startScheduledIngestion({
      redisUrl: "redis://localhost:6379",
      config: { enabled: true, intervalMs: 120_000 },
      log,
      setIntervalFn,
      clearIntervalFn,
      createQueue: () =>
        ({
          add: queueAdd,
          close: queueClose,
        }) as unknown as import("bullmq").Queue,
      createDeps: () => ({
        listEnabledCompanySources,
        enqueueCompanySource: async (companySourceId) => {
          await queueAdd("ingest-company-source", {
            companySourceId,
            triggeredBy: SCHEDULED_TRIGGERED_BY,
          });
        },
        log,
      }),
    });

    await vi.waitFor(() => {
      expect(listEnabledCompanySources).toHaveBeenCalled();
    });

    expect(queueAdd).toHaveBeenCalledWith("ingest-company-source", {
      companySourceId: "src_1",
      triggeredBy: SCHEDULED_TRIGGERED_BY,
    });
    expect(setIntervalFn).toHaveBeenCalledWith(expect.any(Function), 120_000);

    await handle.stop();

    expect(clearIntervalFn).toHaveBeenCalledWith(42);
    expect(queueClose).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("[scheduler] stopped scheduled ingestion");
  });

  it("skips overlapping interval ticks while the initial tick is still running", async () => {
    const log = vi.fn();
    let releaseTick: (() => void) | undefined;
    const tickStarted = new Promise<void>((resolve) => {
      releaseTick = resolve;
    });
    const listEnabledCompanySources = vi.fn(async () => {
      await tickStarted;
      return [{ id: "src_1" }];
    });
    const queueAdd = vi.fn().mockResolvedValue({ id: "job_1" });
    const intervalCallbacks: Array<() => void> = [];
    const setIntervalFn = vi.fn((callback: () => void) => {
      intervalCallbacks.push(callback);
      return 99 as unknown as NodeJS.Timeout;
    });

    startScheduledIngestion({
      redisUrl: "redis://localhost:6379",
      config: { enabled: true, intervalMs: 120_000 },
      log,
      setIntervalFn,
      createQueue: () =>
        ({
          add: queueAdd,
          close: vi.fn().mockResolvedValue(undefined),
        }) as unknown as import("bullmq").Queue,
      createDeps: () => ({
        listEnabledCompanySources,
        enqueueCompanySource: async (companySourceId) => {
          await queueAdd("ingest-company-source", {
            companySourceId,
            triggeredBy: SCHEDULED_TRIGGERED_BY,
          });
        },
        log,
      }),
    });

    expect(intervalCallbacks).toHaveLength(1);

    void intervalCallbacks[0]?.();
    expect(log).toHaveBeenCalledWith(
      "[scheduler] skipping tick; previous tick still running",
    );

    releaseTick?.();
    await vi.waitFor(() => {
      expect(queueAdd).toHaveBeenCalledOnce();
    });
  });
});
