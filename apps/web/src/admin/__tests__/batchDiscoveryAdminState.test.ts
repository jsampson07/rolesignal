import { describe, expect, it } from "vitest";

import {
  pickBatchDiscoveryRunOnMount,
  resolveLatestCompletedBatchDiscoveryRun,
  shouldClearTransientBatchDiscoveryCompletion,
} from "../batchDiscoveryAdminState.js";
import type { SourceDiscoveryBatchRun } from "../../types/source-discovery-batch.js";

const completedRun: SourceDiscoveryBatchRun = {
  id: "run_completed",
  status: "completed",
  scope: "selected_companies",
  companyIds: ["company_1"],
  triggeredBy: "admin-ui",
  companiesConsidered: 1,
  companiesScanned: 1,
  companiesFailed: 0,
  companiesSkipped: 0,
  candidatesCreated: 1,
  candidatesUpdated: 0,
  candidatesSkipped: 0,
  failures: [],
  errorMessage: null,
  queueJobId: "job_1",
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:05:00.000Z",
  startedAt: "2026-06-15T12:00:00.000Z",
  finishedAt: "2026-06-15T12:05:00.000Z",
};

const runningRun: SourceDiscoveryBatchRun = {
  ...completedRun,
  id: "run_running",
  status: "running",
  finishedAt: null,
};

describe("pickBatchDiscoveryRunOnMount", () => {
  it("does not hydrate terminal historical runs on mount", () => {
    expect(pickBatchDiscoveryRunOnMount([completedRun])).toBeNull();
  });

  it("restores only active runs on mount", () => {
    expect(pickBatchDiscoveryRunOnMount([completedRun, runningRun])).toEqual(runningRun);
  });
});

describe("resolveLatestCompletedBatchDiscoveryRun", () => {
  it("returns the in-session terminal run for the completion banner", () => {
    expect(resolveLatestCompletedBatchDiscoveryRun(completedRun, null)).toEqual(completedRun);
  });

  it("returns null for active runs and dismissed completion feedback", () => {
    expect(resolveLatestCompletedBatchDiscoveryRun(runningRun, null)).toBeNull();
    expect(resolveLatestCompletedBatchDiscoveryRun(completedRun, "run_completed")).toBeNull();
    expect(resolveLatestCompletedBatchDiscoveryRun(null, null)).toBeNull();
  });
});

describe("shouldClearTransientBatchDiscoveryCompletion", () => {
  it("returns true only for terminal completion feedback", () => {
    expect(shouldClearTransientBatchDiscoveryCompletion(completedRun)).toBe(true);
    expect(shouldClearTransientBatchDiscoveryCompletion(runningRun)).toBe(false);
    expect(shouldClearTransientBatchDiscoveryCompletion(null)).toBe(false);
  });
});
