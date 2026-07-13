import { describe, expect, it } from "vitest";

import {
  computeCandidateFilterTierUsage,
  computeJobsScoredForQuery,
  computeJobsScoredSummary,
  computeLatencyMsStats,
  computePercentile,
  computeQueryLatencyMsStats,
  computeSegmentTimingsSummary,
  JOBS_SCORED_INSTRUMENTATION_NOTE,
  toQueryMatchGrouping,
} from "../aggregateSearchPerformance.js";

describe("computePercentile", () => {
  it("returns NaN for an empty sample", () => {
    expect(Number.isNaN(computePercentile([], 50))).toBe(true);
  });

  it("returns the sole value for a single-sample array", () => {
    expect(computePercentile([42], 50)).toBe(42);
    expect(computePercentile([42], 95)).toBe(42);
  });

  it("interpolates percentiles for multi-value samples", () => {
    expect(computePercentile([10, 20, 30, 40], 50)).toBe(25);
    expect(computePercentile([10, 20, 30, 40], 95)).toBe(38.5);
  });
});

describe("computeLatencyMsStats", () => {
  it("returns null stats for an empty sample", () => {
    expect(computeLatencyMsStats([])).toEqual({
      min: null,
      max: null,
      avg: null,
      p50: null,
      p95: null,
      sampleCount: 0,
    });
  });

  it("computes min, avg, max, p50, and p95", () => {
    expect(computeLatencyMsStats([100, 300, 200, 400, 500])).toEqual({
      min: 100,
      max: 500,
      avg: 300,
      p50: 300,
      p95: 480,
      sampleCount: 5,
    });
  });
});

describe("computeQueryLatencyMsStats", () => {
  it("includes rounded per-run samples", () => {
    expect(computeQueryLatencyMsStats([100.04, 200.06])).toEqual({
      min: 100,
      max: 200.1,
      avg: 150.1,
      p50: 150.1,
      p95: 195.1,
      sampleCount: 2,
      runs: [100, 200.1],
    });
  });
});

describe("computeJobsScoredForQuery", () => {
  it("scores one corpus pass for non-fallback queries", () => {
    expect(computeJobsScoredForQuery(1934, false)).toBe(1934);
  });

  it("scores two corpus passes when fallback activates", () => {
    expect(computeJobsScoredForQuery(1934, true)).toBe(3868);
  });
});

describe("computeJobsScoredSummary", () => {
  it("returns zero totals for empty input", () => {
    expect(
      computeJobsScoredSummary({
        jobsScoredPerQuery: [],
        executionCount: 1,
      }),
    ).toEqual({
      total: 0,
      minPerQuery: 0,
      maxPerQuery: 0,
      avgPerQuery: 0,
      derivationNote: JOBS_SCORED_INSTRUMENTATION_NOTE,
    });
  });

  it("aggregates per-query jobs scored across executions", () => {
    expect(
      computeJobsScoredSummary({
        jobsScoredPerQuery: [100, 200],
        executionCount: 3,
      }),
    ).toEqual({
      total: 900,
      minPerQuery: 100,
      maxPerQuery: 200,
      avgPerQuery: 150,
      derivationNote: JOBS_SCORED_INSTRUMENTATION_NOTE,
    });
  });
});

describe("computeSegmentTimingsSummary", () => {
  it("aggregates segment timing stats across benchmark runs", () => {
    expect(
      computeSegmentTimingsSummary({
        timingsMs: [
          {
            candidateCountMs: 10,
            candidateFetchMs: 20,
            scoringMs: 100,
            classificationMs: 5,
          },
          {
            candidateCountMs: 30,
            candidateFetchMs: 40,
            scoringMs: 200,
            classificationMs: 15,
          },
        ],
      }),
    ).toEqual({
      candidateCountMs: {
        min: 10,
        max: 30,
        avg: 20,
        p50: 20,
        p95: 29,
        sampleCount: 2,
      },
      candidateFetchMs: {
        min: 20,
        max: 40,
        avg: 30,
        p50: 30,
        p95: 39,
        sampleCount: 2,
      },
      scoringMs: {
        min: 100,
        max: 200,
        avg: 150,
        p50: 150,
        p95: 195,
        sampleCount: 2,
      },
      classificationMs: {
        min: 5,
        max: 15,
        avg: 10,
        p50: 10,
        p95: 14.5,
        sampleCount: 2,
      },
    });
  });
});

describe("computeCandidateFilterTierUsage", () => {
  it("counts tier usage across query diagnostics", () => {
    expect(
      computeCandidateFilterTierUsage([
        {
          openCorpusCount: 100,
          candidateCount: 40,
          jobsScored: 40,
          candidateFilterTier: "A",
          performanceRecallFallbackUsed: false,
          productFallbackScoringPass: false,
          scoringPassCount: 1,
          timingsMs: {
            candidateCountMs: 1,
            candidateFetchMs: 2,
            scoringMs: 3,
            classificationMs: 4,
          },
        },
        {
          openCorpusCount: 100,
          candidateCount: 100,
          jobsScored: 100,
          candidateFilterTier: "full_corpus",
          performanceRecallFallbackUsed: true,
          productFallbackScoringPass: false,
          scoringPassCount: 1,
          timingsMs: {
            candidateCountMs: 5,
            candidateFetchMs: 6,
            scoringMs: 7,
            classificationMs: 8,
          },
        },
      ]),
    ).toEqual({
      A: 1,
      B: 0,
      C: 0,
      full_corpus: 1,
    });
  });
});

describe("toQueryMatchGrouping", () => {
  it("defaults missing match grouping to zeros", () => {
    expect(toQueryMatchGrouping(undefined)).toEqual({
      strictMatchCount: 0,
      relatedMatchCount: 0,
      fallbackMatchCount: 0,
      fallbackActivated: false,
    });
  });
});
