import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS,
  MIN_SAVED_SEARCH_CHECK_INTERVAL_MS,
  isWithinSavedSearchCheckCooldown,
  parseSavedSearchCheckSchedulerConfig,
  resolveLatestRunCheckedAt,
  resolveSavedSearchCheckCooldownMs,
  runScheduledSavedSearchChecksTick,
  startScheduledSavedSearchChecks,
} from "../scheduled-saved-search-checks.js";

describe("parseSavedSearchCheckSchedulerConfig", () => {
  it("is disabled by default", () => {
    expect(parseSavedSearchCheckSchedulerConfig({})).toEqual({
      enabled: false,
      intervalMs: DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS,
      cooldownMs: DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS,
    });
  });

  it("enables only when SAVED_SEARCH_CHECK_SCHEDULER_ENABLED is true", () => {
    expect(
      parseSavedSearchCheckSchedulerConfig({ SAVED_SEARCH_CHECK_SCHEDULER_ENABLED: "true" }),
    ).toMatchObject({ enabled: true });

    expect(
      parseSavedSearchCheckSchedulerConfig({ SAVED_SEARCH_CHECK_SCHEDULER_ENABLED: "false" }),
    ).toMatchObject({ enabled: false });
  });

  it("uses configured interval and defaults cooldown to interval", () => {
    expect(
      parseSavedSearchCheckSchedulerConfig({
        SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS: "120000",
      }),
    ).toEqual({
      enabled: false,
      intervalMs: 120_000,
      cooldownMs: 120_000,
    });
  });

  it("falls back to default interval for invalid values", () => {
    const warn = vi.fn();

    expect(
      parseSavedSearchCheckSchedulerConfig(
        { SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS: "bad" },
        warn,
      ),
    ).toMatchObject({ intervalMs: DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS });
    expect(warn).toHaveBeenCalledOnce();
  });

  it("falls back to default interval when below the minimum", () => {
    const warn = vi.fn();

    expect(
      parseSavedSearchCheckSchedulerConfig(
        {
          SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS: String(
            MIN_SAVED_SEARCH_CHECK_INTERVAL_MS - 1,
          ),
        },
        warn,
      ),
    ).toMatchObject({ intervalMs: DEFAULT_SAVED_SEARCH_CHECK_INTERVAL_MS });
    expect(warn).toHaveBeenCalledOnce();
  });

  it("accepts an explicit cooldown override", () => {
    expect(
      parseSavedSearchCheckSchedulerConfig({
        SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS: "120000",
        SAVED_SEARCH_CHECK_COOLDOWN_MS: "300000",
      }),
    ).toEqual({
      enabled: false,
      intervalMs: 120_000,
      cooldownMs: 300_000,
    });
  });
});

describe("resolveSavedSearchCheckCooldownMs", () => {
  it("falls back to interval when cooldown is invalid", () => {
    const warn = vi.fn();

    expect(resolveSavedSearchCheckCooldownMs(120_000, "bad", warn)).toBe(120_000);
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe("isWithinSavedSearchCheckCooldown", () => {
  it("returns false when there is no prior run", () => {
    expect(isWithinSavedSearchCheckCooldown(null, 60_000)).toBe(false);
  });

  it("returns true when the latest run is inside the cooldown window", () => {
    const now = new Date("2026-06-08T13:00:00.000Z");
    const latestCheckedAt = new Date("2026-06-08T12:59:30.000Z");

    expect(isWithinSavedSearchCheckCooldown(latestCheckedAt, 60_000, now)).toBe(true);
  });

  it("returns false when the latest run is outside the cooldown window", () => {
    const now = new Date("2026-06-08T13:00:00.000Z");
    const latestCheckedAt = new Date("2026-06-08T12:00:00.000Z");

    expect(isWithinSavedSearchCheckCooldown(latestCheckedAt, 60_000, now)).toBe(false);
  });
});

describe("resolveLatestRunCheckedAt", () => {
  it("prefers finishedAt when present", () => {
    const startedAt = new Date("2026-06-08T12:00:00.000Z");
    const finishedAt = new Date("2026-06-08T12:00:01.000Z");

    expect(resolveLatestRunCheckedAt({ startedAt, finishedAt })).toEqual(finishedAt);
  });
});

describe("runScheduledSavedSearchChecksTick", () => {
  const log = vi.fn();

  beforeEach(() => {
    log.mockReset();
  });

  it("checks eligible saved searches and reuses persistent run logic", async () => {
    const runSavedSearchCheck = vi.fn().mockResolvedValue({
      runId: "run_1",
      matchCount: 2,
      newMatchCount: 1,
    });

    const result = await runScheduledSavedSearchChecksTick(
      {
        listEligibleSavedSearches: vi.fn().mockResolvedValue([
          { id: "saved_search_1" },
          { id: "saved_search_2" },
        ]),
        getLatestRunCheckedAt: vi.fn().mockResolvedValue(null),
        runSavedSearchCheck,
        log,
      },
      { cooldownMs: 0 },
    );

    expect(result).toEqual({ checked: 2, skipped: 0, errors: 0, total: 2 });
    expect(runSavedSearchCheck).toHaveBeenNthCalledWith(1, "saved_search_1");
    expect(runSavedSearchCheck).toHaveBeenNthCalledWith(2, "saved_search_2");
  });

  it("does nothing when there are no eligible saved searches", async () => {
    const runSavedSearchCheck = vi.fn();

    const result = await runScheduledSavedSearchChecksTick({
      listEligibleSavedSearches: vi.fn().mockResolvedValue([]),
      getLatestRunCheckedAt: vi.fn(),
      runSavedSearchCheck,
      log,
    });

    expect(result).toEqual({ checked: 0, skipped: 0, errors: 0, total: 0 });
    expect(runSavedSearchCheck).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      "[saved-search-scheduler] no user-owned saved searches to check",
    );
  });

  it("skips saved searches checked inside the cooldown window", async () => {
    const now = new Date();
    const recentCheckedAt = new Date(now.getTime() - 30_000);
    const runSavedSearchCheck = vi.fn().mockResolvedValue({
      runId: "run_2",
      matchCount: 1,
      newMatchCount: 0,
    });

    const result = await runScheduledSavedSearchChecksTick(
      {
        listEligibleSavedSearches: vi.fn().mockResolvedValue([
          { id: "saved_search_recent" },
          { id: "saved_search_due" },
        ]),
        getLatestRunCheckedAt: vi
          .fn()
          .mockResolvedValueOnce(recentCheckedAt)
          .mockResolvedValueOnce(null),
        runSavedSearchCheck,
        log,
      },
      { cooldownMs: 60_000 },
    );

    expect(result).toEqual({ checked: 1, skipped: 1, errors: 0, total: 2 });
    expect(runSavedSearchCheck).toHaveBeenCalledOnce();
    expect(runSavedSearchCheck).toHaveBeenCalledWith("saved_search_due");
    expect(log).toHaveBeenCalledWith(
      "[saved-search-scheduler] skipping savedSearchId=saved_search_recent; checked recently",
    );
    expect(isWithinSavedSearchCheckCooldown(recentCheckedAt, 60_000, now)).toBe(true);
  });

  it("continues checking after individual failures", async () => {
    const runSavedSearchCheck = vi
      .fn()
      .mockRejectedValueOnce(new Error("search failed"))
      .mockResolvedValueOnce({
        runId: "run_ok",
        matchCount: 1,
        newMatchCount: 1,
      });

    const result = await runScheduledSavedSearchChecksTick(
      {
        listEligibleSavedSearches: vi.fn().mockResolvedValue([
          { id: "saved_search_bad" },
          { id: "saved_search_ok" },
        ]),
        getLatestRunCheckedAt: vi.fn().mockResolvedValue(null),
        runSavedSearchCheck,
        log,
      },
      { cooldownMs: 0 },
    );

    expect(result).toEqual({ checked: 1, skipped: 0, errors: 1, total: 2 });
    expect(runSavedSearchCheck).toHaveBeenCalledTimes(2);
  });
});

describe("startScheduledSavedSearchChecks", () => {
  it("runs an initial tick and clears the interval on stop", async () => {
    const log = vi.fn();
    const clearIntervalFn = vi.fn();
    const setIntervalFn = vi.fn(() => 42 as unknown as NodeJS.Timeout);
    const runSavedSearchCheck = vi.fn().mockResolvedValue({
      runId: "run_1",
      matchCount: 0,
      newMatchCount: 0,
    });

    const handle = startScheduledSavedSearchChecks({
      config: { enabled: true, intervalMs: 120_000, cooldownMs: 120_000 },
      log,
      setIntervalFn,
      clearIntervalFn,
      createDeps: () => ({
        listEligibleSavedSearches: vi.fn().mockResolvedValue([{ id: "saved_search_1" }]),
        getLatestRunCheckedAt: vi.fn().mockResolvedValue(null),
        runSavedSearchCheck,
        log,
      }),
    });

    await vi.waitFor(() => {
      expect(runSavedSearchCheck).toHaveBeenCalledWith("saved_search_1");
    });

    expect(setIntervalFn).toHaveBeenCalledWith(expect.any(Function), 120_000);

    await handle.stop();

    expect(clearIntervalFn).toHaveBeenCalledWith(42);
    expect(log).toHaveBeenCalledWith(
      "[saved-search-scheduler] stopped scheduled saved-search checks",
    );
  });
});
