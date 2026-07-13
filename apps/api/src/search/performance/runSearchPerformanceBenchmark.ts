import { performance } from "node:perf_hooks";

import { jobRepository } from "../../repositories/job.repository.js";
import { searchService } from "../../services/search.service.js";
import { DEFAULT_SEARCH_LIMIT } from "../parseSearchPagination.js";
import type { SearchExecutionDiagnostics } from "../searchCandidate.types.js";
import {
  computeCandidateFilterTierUsage,
  computeJobsScoredSummary,
  computeLatencyMsStats,
  computeQueryLatencyMsStats,
  computeSegmentTimingsSummary,
  toQueryMatchGrouping,
} from "./aggregateSearchPerformance.js";
import { SEARCH_PERFORMANCE_QUERY_SET } from "./performanceQuerySet.js";
import type {
  RunSearchPerformanceBenchmarkOptions,
  SearchPerformanceCorpus,
  SearchPerformanceEnvironment,
  SearchPerformanceQueryResult,
  SearchPerformanceReport,
} from "./searchPerformanceTypes.js";
import { SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION } from "./searchPerformanceTypes.js";

export const SEARCH_PERFORMANCE_METHODOLOGY_NOTE =
  "Local/internal service-level benchmark measuring searchService.searchForBenchmark() wall-clock time on the paginated candidate-generation path. Includes DB candidate fetch/count, query parsing, in-memory scoring, match classification, and optional product fallback scoring. Excludes HTTP routing, auth, and JSON serialization. Not production API latency.";

export type SearchPerformanceDependencies = {
  searchForBenchmark: (
    query: string,
    options?: {
      companySlugs?: string[];
      pagination?: { mode: "paginated"; limit: number; offset: number };
    },
  ) => Promise<{
    response: Awaited<ReturnType<typeof searchService.search>>;
    diagnostics: SearchExecutionDiagnostics;
  }>;
  loadCorpus: () => Promise<{ openJobs: number; companyCount: number }>;
};

export type RunSearchPerformanceBenchmarkInternalOptions =
  RunSearchPerformanceBenchmarkOptions & {
    dependencies?: SearchPerformanceDependencies;
  };

function buildEnvironment(): SearchPerformanceEnvironment {
  return {
    nodeVersion: process.version,
    platform: process.platform,
    databaseConfigured: Boolean(process.env.DATABASE_URL),
  };
}

function wrapLiveModeError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("connect") ||
    lower.includes("database") ||
    lower.includes("prisma") ||
    lower.includes("environment variable") ||
    lower.includes("invalid `prisma")
  ) {
    return new Error(
      [
        "Live search performance benchmark requires a configured database.",
        "Ensure DATABASE_URL is set in the repo .env and Postgres is running with migrated/seeded data.",
        `Underlying error: ${message}`,
      ].join(" "),
    );
  }

  return error instanceof Error ? error : new Error(message);
}

function createLiveDependencies(): SearchPerformanceDependencies {
  return {
    searchForBenchmark: (query, options) => searchService.searchForBenchmark(query, options),
    loadCorpus: async () => {
      const jobs = await jobRepository.findOpenWithCompany();
      return {
        openJobs: jobs.length,
        companyCount: new Set(jobs.map((job) => job.company.slug)).size,
      };
    },
  };
}

async function resolveDependencies(
  options: RunSearchPerformanceBenchmarkInternalOptions,
): Promise<SearchPerformanceDependencies> {
  if (options.dependencies) {
    return options.dependencies;
  }

  if (options.mode !== "live") {
    throw new Error(
      'Fixture mode is only supported in tests with injected dependencies. Use --mode=live for CLI benchmarks.',
    );
  }

  return createLiveDependencies();
}

function buildCorpusSummary(input: {
  mode: RunSearchPerformanceBenchmarkOptions["mode"];
  openJobs: number;
  companyCount: number;
  companySlugs?: string[];
}): SearchPerformanceCorpus {
  if (input.mode === "fixtures") {
    return {
      openJobs: input.openJobs,
      companyCount: input.companyCount,
      source: "injected test corpus",
    };
  }

  const companyFilterNote =
    input.companySlugs && input.companySlugs.length > 0
      ? `Filtered to company slugs: ${input.companySlugs.join(", ")}.`
      : undefined;

  return {
    openJobs: input.openJobs,
    companyCount: input.companyCount,
    source: "open jobs from database via jobRepository.countOpenJobs",
    ...(companyFilterNote ? { note: companyFilterNote } : {}),
  };
}

async function loadCorpusForRun(input: {
  dependencies: SearchPerformanceDependencies;
  companySlugs?: string[];
  usesInjectedDependencies: boolean;
}): Promise<{ openJobs: number; companyCount: number }> {
  if (input.usesInjectedDependencies) {
    return input.dependencies.loadCorpus();
  }

  try {
    const openJobs = await jobRepository.countOpenJobs(
      input.companySlugs && input.companySlugs.length > 0
        ? { companySlugs: input.companySlugs }
        : undefined,
    );
    const jobs = await jobRepository.findOpenWithCompany(
      input.companySlugs && input.companySlugs.length > 0
        ? { companySlugs: input.companySlugs }
        : undefined,
    );

    return {
      openJobs,
      companyCount: new Set(jobs.map((job) => job.company.slug)).size,
    };
  } catch (error) {
    throw wrapLiveModeError(error);
  }
}

export async function runSearchPerformanceBenchmark(
  options: RunSearchPerformanceBenchmarkInternalOptions,
): Promise<SearchPerformanceReport> {
  const iterations = options.iterations;
  const companySlugs =
    options.companySlugs && options.companySlugs.length > 0
      ? options.companySlugs
      : undefined;
  const dependencies = await resolveDependencies(options);
  const corpusCounts = await loadCorpusForRun({
    dependencies,
    companySlugs,
    usesInjectedDependencies: options.dependencies !== undefined,
  });
  const openJobsInCorpus = corpusCounts.openJobs;
  const queryDefinitions = SEARCH_PERFORMANCE_QUERY_SET.queries;
  const benchmarkPagination = {
    mode: "paginated" as const,
    limit: DEFAULT_SEARCH_LIMIT,
    offset: 0,
  };

  if (options.warmup && queryDefinitions.length > 0) {
    try {
      await dependencies.searchForBenchmark(queryDefinitions[0]!.query, {
        ...(companySlugs ? { companySlugs } : {}),
        pagination: benchmarkPagination,
      });
    } catch (error) {
      throw wrapLiveModeError(error);
    }
  }

  const queryResults: SearchPerformanceQueryResult[] = [];
  const allLatencyRuns: number[] = [];
  const allSegmentTimings: SearchExecutionDiagnostics["timingsMs"][] = [];

  for (const definition of queryDefinitions) {
    const latencyRuns: number[] = [];
    let lastDiagnostics: SearchExecutionDiagnostics | null = null;
    let lastResponse: Awaited<ReturnType<typeof searchService.search>> | null = null;

    for (let iteration = 0; iteration < iterations; iteration += 1) {
      const startedAt = performance.now();

      try {
        const benchmarkResult = await dependencies.searchForBenchmark(definition.query, {
          ...(companySlugs ? { companySlugs } : {}),
          pagination: benchmarkPagination,
        });
        lastResponse = benchmarkResult.response;
        lastDiagnostics = benchmarkResult.diagnostics;
        allSegmentTimings.push(benchmarkResult.diagnostics.timingsMs);
      } catch (error) {
        throw wrapLiveModeError(error);
      }

      const latencyMs = performance.now() - startedAt;
      latencyRuns.push(latencyMs);
      allLatencyRuns.push(latencyMs);
    }

    const matchGrouping = toQueryMatchGrouping(lastResponse!.meta.matchGrouping);
    const diagnostics = lastDiagnostics!;

    queryResults.push({
      id: definition.id,
      query: definition.query,
      latencyMs: computeQueryLatencyMsStats(latencyRuns),
      openCorpusCount: diagnostics.openCorpusCount,
      jobsFetched: diagnostics.candidateCount,
      jobsScored: diagnostics.jobsScored,
      fallbackActivated: matchGrouping.fallbackActivated,
      totalMatches: lastResponse!.meta.totalMatches,
      matchGrouping,
      diagnostics: {
        openCorpusCount: diagnostics.openCorpusCount,
        candidateCount: diagnostics.candidateCount,
        jobsScored: diagnostics.jobsScored,
        candidateFilterTier: diagnostics.candidateFilterTier,
        performanceRecallFallbackUsed: diagnostics.performanceRecallFallbackUsed,
        productFallbackScoringPass: diagnostics.productFallbackScoringPass,
        scoringPassCount: diagnostics.scoringPassCount,
        timingsMs: diagnostics.timingsMs,
      },
    });
  }

  const jobsScoredPerQuery = queryResults.map((result) => result.jobsScored);
  const fallbackActivatedQueryCount = queryResults.filter(
    (result) => result.fallbackActivated,
  ).length;
  const performanceRecallFallbackQueryCount = queryResults.filter(
    (result) => result.diagnostics.performanceRecallFallbackUsed,
  ).length;
  const representativeDiagnostics = queryResults.map((result) => result.diagnostics);

  return {
    schemaVersion: SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION,
    generatedAt: (options.now ?? new Date()).toISOString(),
    environment: buildEnvironment(),
    options: {
      mode: options.mode,
      iterations: options.iterations,
      warmup: options.warmup,
      ...(companySlugs ? { companySlugs } : {}),
    },
    querySet: {
      id: SEARCH_PERFORMANCE_QUERY_SET.id,
      source: SEARCH_PERFORMANCE_QUERY_SET.source,
      queryCount: queryDefinitions.length,
    },
    corpus: buildCorpusSummary({
      mode: options.mode,
      openJobs: openJobsInCorpus,
      companyCount: corpusCounts.companyCount,
      companySlugs,
    }),
    summary: {
      latencyMs: computeLatencyMsStats(allLatencyRuns),
      segmentTimingsMs: computeSegmentTimingsSummary({ timingsMs: allSegmentTimings }),
      jobsScored: computeJobsScoredSummary({
        jobsScoredPerQuery,
        executionCount: iterations,
      }),
      fallbackActivatedQueryCount,
      benchmarkExecutionCount: queryDefinitions.length * iterations,
      candidateFilterTierUsage: computeCandidateFilterTierUsage(representativeDiagnostics),
      performanceRecallFallbackQueryCount,
    },
    queries: queryResults,
    methodologyNote: SEARCH_PERFORMANCE_METHODOLOGY_NOTE,
  };
}
