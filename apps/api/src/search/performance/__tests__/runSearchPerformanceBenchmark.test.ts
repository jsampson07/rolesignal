import { describe, expect, it } from "vitest";

import {
  buildSearchPerformanceOutputBasename,
  formatSearchPerformanceReportJson,
  formatSearchPerformanceReportMarkdown,
} from "../formatSearchPerformanceReport.js";
import { runSearchPerformanceBenchmark } from "../runSearchPerformanceBenchmark.js";
import type { SearchResponse } from "../../search.types.js";
import { SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION } from "../searchPerformanceTypes.js";

function buildMockSearchResponse(input: {
  query: string;
  totalMatches: number;
  fallbackActivated?: boolean;
}): SearchResponse {
  return {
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
        strictMatchCount: input.fallbackActivated ? 0 : input.totalMatches,
        relatedMatchCount: 0,
        fallbackMatchCount: input.fallbackActivated ? input.totalMatches : 0,
        fallbackActivated: input.fallbackActivated ?? false,
        fallbackReason: input.fallbackActivated ? "No strict matches found." : null,
        fallbackDetail: input.fallbackActivated ? "Showing broader matches." : null,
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
        search: async (query) =>
          buildMockSearchResponse({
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
    expect(markdown).toContain("Open jobs in corpus: 100");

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
        search: async (query) =>
          buildMockSearchResponse({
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
  it("runs all audit queries through the injected search path", async () => {
    const searchedQueries: string[] = [];

    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: true,
      dependencies: {
        search: async (query) => {
          searchedQueries.push(query);
          return buildMockSearchResponse({
            query,
            totalMatches: 3,
          });
        },
        loadCorpus: async () => ({ openJobs: 25, companyCount: 1 }),
      },
    });

    expect(searchedQueries.length).toBe(17);
    expect(report.queries.every((query) => query.jobsFetched === 25)).toBe(true);
    expect(report.queries.every((query) => query.jobsScored === 25)).toBe(true);
    expect(report.summary.jobsScored.total).toBe(16 * 25);
  });

  it("derives double jobs scored when fallback activates", async () => {
    const report = await runSearchPerformanceBenchmark({
      mode: "fixtures",
      iterations: 1,
      warmup: false,
      dependencies: {
        search: async (query) =>
          buildMockSearchResponse({
            query,
            totalMatches: 8,
            fallbackActivated: query === "entry level frontend",
          }),
        loadCorpus: async () => ({ openJobs: 40, companyCount: 3 }),
      },
    });

    const fallbackQuery = report.queries.find((query) => query.id === "entry-level-frontend");

    expect(fallbackQuery?.fallbackActivated).toBe(true);
    expect(fallbackQuery?.jobsScored).toBe(80);
    expect(report.summary.fallbackActivatedQueryCount).toBe(1);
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
