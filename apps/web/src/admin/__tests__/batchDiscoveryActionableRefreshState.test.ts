import { describe, expect, it, vi } from "vitest";

import {
  batchDiscoveryExpectedCandidateChanges,
  hasActionableDiscoveriesChanged,
  runTerminalBatchActionableDiscoveryRefresh,
  shouldPollActionableDiscoveriesAfterFetch,
  shouldStopActionableRefreshPoll,
  ACTIONABLE_REFRESH_POLL_MAX_MS,
} from "../batchDiscoveryActionableRefreshState.js";
import type { DiscoveredCompanySourceResponse } from "../../types/source-discovery.js";
import type { SourceDiscoveryBatchRun } from "../../types/source-discovery-batch.js";
import {
  SOURCE_DISCOVERY_RUN_STATUS_COMPLETED,
  SOURCE_DISCOVERY_RUN_STATUS_FAILED,
} from "../../types/source-discovery-batch.js";

function mockDiscovery(
  overrides?: Partial<DiscoveredCompanySourceResponse>,
): DiscoveredCompanySourceResponse {
  return {
    id: "disc_1",
    companyId: "company_1",
    companyName: "Acme",
    websiteUrl: null,
    careersUrl: "https://acme.example/careers",
    provider: "greenhouse",
    externalId: "acme",
    sourceUrl: "https://boards.greenhouse.io/acme",
    status: "pending",
    confidence: 0.9,
    evidence: null,
    errorMessage: null,
    convertedCompanySourceId: null,
    createdAt: "2026-06-15T12:00:00.000Z",
    updatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

function mockRun(overrides?: Partial<SourceDiscoveryBatchRun>): SourceDiscoveryBatchRun {
  return {
    id: "run_1",
    status: SOURCE_DISCOVERY_RUN_STATUS_COMPLETED,
    scope: "all_with_careers_url",
    companyIds: null,
    triggeredBy: "admin",
    createdAt: "2026-06-15T12:00:00.000Z",
    updatedAt: "2026-06-15T12:05:00.000Z",
    startedAt: "2026-06-15T12:01:00.000Z",
    finishedAt: "2026-06-15T12:05:00.000Z",
    companiesConsidered: 2,
    companiesScanned: 2,
    companiesFailed: 0,
    companiesSkipped: 0,
    candidatesCreated: 1,
    candidatesUpdated: 0,
    candidatesSkipped: 0,
    errorMessage: null,
    failures: [],
    queueJobId: "job_1",
    ...overrides,
  };
}

describe("batchDiscoveryExpectedCandidateChanges", () => {
  it("returns true when candidates were created or updated", () => {
    expect(batchDiscoveryExpectedCandidateChanges(mockRun({ candidatesCreated: 1 }))).toBe(true);
    expect(batchDiscoveryExpectedCandidateChanges(mockRun({ candidatesUpdated: 2 }))).toBe(true);
  });

  it("returns false when no candidate changes were reported", () => {
    expect(
      batchDiscoveryExpectedCandidateChanges(
        mockRun({ candidatesCreated: 0, candidatesUpdated: 0 }),
      ),
    ).toBe(false);
  });
});

describe("hasActionableDiscoveriesChanged", () => {
  it("detects new IDs, removed IDs, and updated timestamps", () => {
    const before = [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }];

    expect(hasActionableDiscoveriesChanged(before, [{ id: "disc_2", updatedAt: "2026-06-15T12:00:00.000Z" }])).toBe(
      true,
    );
    expect(hasActionableDiscoveriesChanged(before, [])).toBe(true);
    expect(
      hasActionableDiscoveriesChanged(before, [{ id: "disc_1", updatedAt: "2026-06-15T12:05:00.000Z" }]),
    ).toBe(true);
    expect(
      hasActionableDiscoveriesChanged(before, [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }]),
    ).toBe(false);
  });
});

describe("shouldStopActionableRefreshPoll", () => {
  it("stops immediately when no candidate changes are expected", () => {
    const result = shouldStopActionableRefreshPoll({
      run: mockRun({ candidatesCreated: 0, candidatesUpdated: 0 }),
      beforeSnapshot: [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }],
      afterDiscoveries: [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }],
      startedAtMs: 0,
      nowMs: 1000,
    });

    expect(result).toEqual({ stop: true, timedOut: false });
  });

  it("stops when actionable discoveries changed", () => {
    const result = shouldStopActionableRefreshPoll({
      run: mockRun({ candidatesCreated: 1 }),
      beforeSnapshot: [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }],
      afterDiscoveries: [{ id: "disc_1", updatedAt: "2026-06-15T12:05:00.000Z" }],
      startedAtMs: 0,
      nowMs: 1000,
    });

    expect(result).toEqual({ stop: true, timedOut: false });
  });

  it("times out after the max poll duration", () => {
    const result = shouldStopActionableRefreshPoll({
      run: mockRun({ candidatesCreated: 1 }),
      beforeSnapshot: [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }],
      afterDiscoveries: [{ id: "disc_1", updatedAt: "2026-06-15T12:00:00.000Z" }],
      startedAtMs: 0,
      nowMs: ACTIONABLE_REFRESH_POLL_MAX_MS,
    });

    expect(result).toEqual({ stop: true, timedOut: true });
  });
});

describe("shouldPollActionableDiscoveriesAfterFetch", () => {
  it("polls only for completed runs with expected candidate changes", () => {
    expect(shouldPollActionableDiscoveriesAfterFetch(mockRun())).toBe(true);
    expect(
      shouldPollActionableDiscoveriesAfterFetch(
        mockRun({ status: SOURCE_DISCOVERY_RUN_STATUS_FAILED }),
      ),
    ).toBe(false);
    expect(
      shouldPollActionableDiscoveriesAfterFetch(
        mockRun({ candidatesCreated: 0, candidatesUpdated: 0 }),
      ),
    ).toBe(false);
  });
});

describe("runTerminalBatchActionableDiscoveryRefresh", () => {
  it("applies discoveries and stops after one fetch when no changes are expected", async () => {
    const onDiscoveries = vi.fn();
    const sleepFn = vi.fn(async () => {});

    const result = await runTerminalBatchActionableDiscoveryRefresh({
      run: mockRun({ candidatesCreated: 0, candidatesUpdated: 0 }),
      beforeDiscoveries: [mockDiscovery()],
      fetchActionable: async () => [mockDiscovery()],
      onDiscoveries,
      onError: vi.fn(),
      sleepFn,
    });

    expect(result).toEqual({ timedOut: false });
    expect(onDiscoveries).toHaveBeenCalledTimes(1);
    expect(sleepFn).not.toHaveBeenCalled();
  });

  it("polls until actionable discoveries change", async () => {
    const onDiscoveries = vi.fn();
    const sleepFn = vi.fn(async () => {});
    let fetchCount = 0;

    const result = await runTerminalBatchActionableDiscoveryRefresh({
      run: mockRun({ candidatesCreated: 0, candidatesUpdated: 1 }),
      beforeDiscoveries: [mockDiscovery()],
      fetchActionable: async () => {
        fetchCount += 1;
        if (fetchCount === 1) {
          return [mockDiscovery()];
        }

        return [mockDiscovery({ updatedAt: "2026-06-15T12:10:00.000Z" })];
      },
      onDiscoveries,
      onError: vi.fn(),
      sleepFn,
    });

    expect(result).toEqual({ timedOut: false });
    expect(onDiscoveries).toHaveBeenCalledTimes(2);
    expect(sleepFn).toHaveBeenCalledTimes(1);
  });

  it("performs one fetch for failed batch runs even when candidates changed", async () => {
    const onDiscoveries = vi.fn();
    const sleepFn = vi.fn(async () => {});

    await runTerminalBatchActionableDiscoveryRefresh({
      run: mockRun({
        status: SOURCE_DISCOVERY_RUN_STATUS_FAILED,
        candidatesCreated: 2,
      }),
      beforeDiscoveries: [],
      fetchActionable: async () => [mockDiscovery()],
      onDiscoveries,
      onError: vi.fn(),
      sleepFn,
    });

    expect(onDiscoveries).toHaveBeenCalledTimes(1);
    expect(sleepFn).not.toHaveBeenCalled();
  });

  it("returns timedOut when polling exceeds the max duration", async () => {
    const onDiscoveries = vi.fn();
    let nowMs = 0;

    const result = await runTerminalBatchActionableDiscoveryRefresh({
      run: mockRun({ candidatesCreated: 1 }),
      beforeDiscoveries: [mockDiscovery()],
      fetchActionable: async () => [mockDiscovery()],
      onDiscoveries,
      onError: vi.fn(),
      sleepFn: async () => {
        nowMs += ACTIONABLE_REFRESH_POLL_MAX_MS;
      },
      nowFn: () => nowMs,
    });

    expect(result).toEqual({ timedOut: true });
    expect(onDiscoveries).toHaveBeenCalled();
  });

  it("routes fetch errors through onError and exits", async () => {
    const onError = vi.fn();

    const result = await runTerminalBatchActionableDiscoveryRefresh({
      run: mockRun(),
      beforeDiscoveries: [],
      fetchActionable: async () => {
        throw new Error("network failed");
      },
      onDiscoveries: vi.fn(),
      onError,
    });

    expect(result).toEqual({ timedOut: false });
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
