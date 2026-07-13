import { describe, expect, it } from "vitest";

import {
  buildSearchPerformanceOutputBasename,
  formatSearchPerformanceReportJson,
  formatSearchPerformanceReportMarkdown,
} from "../formatSearchPerformanceReport.js";
import { runSearchPerformanceBenchmark } from "../runSearchPerformanceBenchmark.js";
import type { SearchResponse } from "../../search.types.js";
import type { SearchExecutionDiagnostics } from "../../searchCandidate.types.js";
import { SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION } from "../searchPerformanceTypes.js";

function buildMockBenchmarkResult(input: {
  query: string;
  totalMatches: number;
  openCorpusCount?: number;
  candidateCount?: number;
  fallbackActivated?: boolean;
  candidateFilterTier?: SearchExecutionDiagnostics["candidateFilterTier"];
  performanceRecallFallbackUsed?: boolean;
}): {
  response: SearchResponse;
  diagnostics: SearchExecutionDiagnostics;
} {
  const openCorpusCount = input.openCorpusCount ?? 100;
  const candidateCount = input.candidateCount ?? 40;
  const productFallbackScoringPass = input.fallbackActivated ?? false;
  const scoringPassCount = productFallbackScoringPass ? 2 : 1;

  return {
    response: {
      query: input.query,
      results: [],
      meta: {
        resultCount: input.totalMatches,
        totalMatches: input.totalMatches,
        returnedCount: input.totalMatches,
        limit: input.totalMatches,
        offset: 0,
        hasMore: false,
        matchGrouping: {
          strictMatchCount: productFallbackScoringPass ? 0 : input.totalMatches,
          relatedMatchCount: 0,
          fallbackMatchCount: productFallbackScoringPass ? input.totalMatches : 0,
          fallbackActivated: productFallbackScoringPass,
          fallbackReason: productFallbackScoringPass ? "No strict matches found." : null,
          fallbackDetail: productFallbackScoringPass ? "Showing broader matches." : null,
        },
      },
    },
    diagnostics: {
      openCorpusCount,
      candidateCount,
      jobsScored: candidateCount * scoringPassCount,
      candidateFilterTier: input.candidateFilterTier ?? "A",
      performanceRecallFallbackUsed: input.performanceRecallFallbackUsed ?? false,
      productFallbackScoringPass,
      scoringPassCount,
      timingsMs: {
        candidateCountMs: 12,
        candidateFetchMs: 34,
        scoringMs: 56,
        classificationMs: 7,
      },
    },
  };
}

describe("formatSearchPerformanceReport", () => {
  it("formats benchmark reports with expected structure", async () => {
    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 2,
      warmup: false,
      now: new Date("2026-06-18T20:00:00.000Z"),
      dependencies: {
        searchForBenchmark: async (query) =>
          buildMockBenchmarkResult({
            query,
            totalMatches: query.includes("frontend") ? 0 : 12,
            fallbackActivated: query.includes("frontend"),
          }),
        loadCorpus: async () => ({ openJobs: 100, companyCount: 4 }),
      },
    });

    const markdown = formatSearchPerformanceReportMarkdown(report);
    const json = formatSearchPerformanceReportJson(report);
    const parsed = JSON.parse(json) as typeof report;

    expect(report.schemaVersion).toBe(SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION);
    expect(report.queries).toHaveLength(16);
    expect(report.summary.benchmarkExecutionCount).toBe(32);

    expect(markdown).toContain("# Search Performance Baseline");
    expect(markdown).toContain("## Executive summary");
    expect(markdown).toContain("## Methodology");
    expect(markdown).toContain("Local/internal service-level benchmark");
    expect(markdown).toContain("Excludes HTTP routing, auth, and JSON serialization");
    expect(markdown).toContain("Not production API latency");
    expect(markdown).toContain("## Per-query results");
    expect(markdown).toContain("## Pipeline segment timings");
    expect(markdown).toContain("Open jobs in corpus: 100");
    expect(markdown).toContain("Candidate filter tier usage");

    expect(parsed.schemaVersion).toBe(SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION);
    expect(parsed.options.mode).toBe("fixtures");
    expect(Array.isArray(parsed.queries)).toBe(true);
    expect(parsed.summary.latencyMs.sampleCount).toBe(32);
  });

  it("builds stable output basenames from report metadata", async () => {
    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: false,
      now: new Date("2026-06-18T20:00:00.000Z"),
      dependencies: {
        searchForBenchmark: async (query) =>
          buildMockBenchmarkResult({
            query,
            totalMatches: 5,
          }),
        loadCorpus: async () => ({ openJobs: 50, companyCount: 2 }),
      },
    });

    const basename = buildSearchPerformanceOutputBasename(report);

    expect(basename.startsWith("search-perf-fixtures-")).toBe(true);
    expect(basename.includes(":")).toBe(false);
  });
});

describe("runSearchPerformanceBenchmark", () => {
  it("runs all audit queries through the injected benchmark search path", async () => {
    const searchedQueries: string[] = [];

    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: true,
      dependencies: {
        searchForBenchmark: async (query) => {
          searchedQueries.push(query);
          return buildMockBenchmarkResult({
            query,
            totalMatches: 3,
            openCorpusCount: 25,
            candidateCount: 25,
          });
        },
        loadCorpus: async () => ({ openJobs: 25, companyCount: 1 }),
      },
    });

    expect(searchedQueries.length).toBe(17);
    expect(report.queries.every((query) => query.openCorpusCount === 25)).toBe(true);
    expect(report.queries.every((query) => query.jobsFetched === 25)).toBe(true);
    expect(report.queries.every((query) => query.jobsScored === 25)).toBe(true);
    expect(report.summary.jobsScored.total).toBe(16 * 25);
  });

  it("records instrumented double jobs scored when product fallback activates", async () => {
    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: false,
      dependencies: {
        searchForBenchmark: async (query) =>
          buildMockBenchmarkResult({
            query,
            totalMatches: 8,
            candidateCount: 40,
            fallbackActivated: query === "entry level frontend",
          }),
        loadCorpus: async () => ({ openJobs: 40, companyCount: 3 }),
      },
    });

    const fallbackQuery = report.queries.find((query) => query.id === "entry-level-frontend");

    expect(fallbackQuery?.fallbackActivated).toBe(true);
    expect(fallbackQuery?.jobsScored).toBe(80);
    expect(fallbackQuery?.diagnostics.productFallbackScoringPass).toBe(true);
    expect(report.summary.fallbackActivatedQueryCount).toBe(1);
  });

  it("tracks candidate filter tier usage and performance recall fallback counts", async () => {
    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: false,
      dependencies: {
        searchForBenchmark: async (query) =>
          buildMockBenchmarkResult({
            query,
            totalMatches: 4,
            candidateCount: query.includes("backend") ? 60 : 100,
            candidateFilterTier: query.includes("backend") ? "B" : "full_corpus",
            performanceRecallFallbackUsed: !query.includes("backend"),
          }),
        loadCorpus: async () => ({ openJobs: 100, companyCount: 2 }),
      },
    });

    expect(report.summary.candidateFilterTierUsage.B).toBeGreaterThan(0);
    expect(report.summary.candidateFilterTierUsage.full_corpus).toBeGreaterThan(0);
    expect(report.summary.performanceRecallFallbackQueryCount).toBeGreaterThan(0);
  });

  it("rejects fixture mode without injected dependencies", async () => {
    await expect(
      runSearchPerformanceBenchmark({
        mode: "fixtures",
        iterations: 1,
        warmup: false,
      }),
    ).rejects.toThrow(/Fixture mode is only supported in tests/);
  });
});
