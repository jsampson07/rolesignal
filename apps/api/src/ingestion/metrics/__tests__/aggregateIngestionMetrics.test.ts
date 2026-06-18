import { describe, expect, it } from "vitest";

import {
  aggregateConnectorErrorsByProvider,
  aggregateJobsByProvider,
  aggregateMissingRunCountDistribution,
  computeConversionRate,
  computeDurationMsStats,
  computeRunDurationMs,
  computeSuccessRate,
  createEmptySourceHealthRollup,
  rollupSourceHealthStatuses,
} from "../aggregateIngestionMetrics.js";

describe("computeSuccessRate", () => {
  it("returns null when there are no terminal runs", () => {
    expect(computeSuccessRate({ running: 2 })).toBeNull();
    expect(computeSuccessRate({})).toBeNull();
  });

  it("computes success rate from success and failed statuses only", () => {
    expect(
      computeSuccessRate({
        success: 3,
        failed: 1,
        running: 5,
      }),
    ).toBe(0.75);
  });
});

describe("computeConversionRate", () => {
  it("returns null when denominator is zero", () => {
    expect(
      computeConversionRate({
        converted: 0,
        pending: 0,
        failed: 0,
        rejected: 0,
      }),
    ).toBeNull();
  });

  it("computes converted over actionable discovery candidates", () => {
    expect(
      computeConversionRate({
        converted: 2,
        pending: 5,
        failed: 1,
        rejected: 2,
      }),
    ).toBeCloseTo(2 / 10);
  });
});

describe("computeDurationMsStats", () => {
  it("returns null stats for an empty sample", () => {
    expect(computeDurationMsStats([])).toEqual({
      min: null,
      avg: null,
      max: null,
      sampleCount: 0,
    });
  });

  it("computes min, avg, and max durations", () => {
    expect(computeDurationMsStats([1000, 3000, 2000])).toEqual({
      min: 1000,
      avg: 2000,
      max: 3000,
      sampleCount: 3,
    });
  });
});

describe("computeRunDurationMs", () => {
  it("returns null when finishedAt is missing", () => {
    expect(
      computeRunDurationMs({
        startedAt: new Date("2026-06-01T00:00:00.000Z"),
        finishedAt: null,
      }),
    ).toBeNull();
  });

  it("returns elapsed milliseconds for finished runs", () => {
    expect(
      computeRunDurationMs({
        startedAt: new Date("2026-06-01T00:00:00.000Z"),
        finishedAt: new Date("2026-06-01T00:00:05.000Z"),
      }),
    ).toBe(5000);
  });
});

describe("rollupSourceHealthStatuses", () => {
  it("starts from an empty rollup and counts statuses", () => {
    expect(createEmptySourceHealthRollup()).toEqual({
      disabled: 0,
      never_run: 0,
      running: 0,
      failing: 0,
      stale: 0,
      healthy: 0,
    });

    expect(
      rollupSourceHealthStatuses(["healthy", "healthy", "failing", "never_run"]),
    ).toEqual({
      disabled: 0,
      never_run: 1,
      running: 0,
      failing: 1,
      stale: 0,
      healthy: 2,
    });
  });
});

describe("aggregateMissingRunCountDistribution", () => {
  it("buckets missing-run counts for open jobs", () => {
    expect(
      aggregateMissingRunCountDistribution([
        { missingRunCount: 0, count: 10 },
        { missingRunCount: 1, count: 2 },
        { missingRunCount: 3, count: 1 },
        { missingRunCount: 5, count: 4 },
      ]),
    ).toEqual({
      "0": 10,
      "1": 2,
      "2": 0,
      "3+": 5,
    });
  });
});

describe("aggregateJobsByProvider", () => {
  it("maps source-level job counts to providers", () => {
    const providerBySourceId = new Map<string, string>([
      ["src_a", "greenhouse"],
      ["src_b", "greenhouse"],
      ["src_c", "lever"],
    ]);

    expect(
      aggregateJobsByProvider({
        jobsBySourceId: [
          { companySourceId: "src_a", count: 3 },
          { companySourceId: "src_b", count: 2 },
          { companySourceId: "src_c", count: 4 },
          { companySourceId: "missing", count: 9 },
        ],
        providerBySourceId,
      }),
    ).toEqual({
      greenhouse: 5,
      lever: 4,
    });
  });
});

describe("aggregateConnectorErrorsByProvider", () => {
  it("maps run-level connector error counts to providers", () => {
    const providerByRunId = new Map<string, string>([
      ["run_a", "ashby"],
      ["run_b", "greenhouse"],
    ]);

    expect(
      aggregateConnectorErrorsByProvider({
        errorsByRunId: [
          { ingestionRunId: "run_a", count: 2 },
          { ingestionRunId: "run_b", count: 1 },
          { ingestionRunId: "run_missing", count: 5 },
        ],
        providerByRunId,
      }),
    ).toEqual([
      { provider: "ashby", count: 2 },
      { provider: "greenhouse", count: 1 },
    ]);
  });
});
