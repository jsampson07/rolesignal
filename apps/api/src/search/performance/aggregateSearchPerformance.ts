import type {
  CandidateFilterTierSummary,
  JobsScoredSummary,
  LatencyMsStats,
  QueryLatencyMsStats,
  SearchPerformanceMatchGroupingSource,
  SearchPerformanceQueryDiagnostics,
  SearchPerformanceQueryMatchGrouping,
  SearchPerformanceSegmentTimingsSummary,
} from "./searchPerformanceTypes.js";
import type { SearchExecutionTimingsMs } from "../searchCandidate.types.js";

export const JOBS_SCORED_INSTRUMENTATION_NOTE =
  "Instrumented from searchService.searchForBenchmark() diagnostics (candidateCount × scoringPassCount).";

export function roundLatencyMs(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computePercentile(sortedValues: readonly number[], percentile: number): number {
  if (sortedValues.length === 0) {
    return NaN;
  }

  if (sortedValues.length === 1) {
    return sortedValues[0]!;
  }

  const clampedPercentile = Math.min(100, Math.max(0, percentile));
  const index = (clampedPercentile / 100) * (sortedValues.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);

  if (lower === upper) {
    return sortedValues[lower]!;
  }

  const weight = index - lower;
  return sortedValues[lower]! * (1 - weight) + sortedValues[upper]! * weight;
}

export function computeLatencyMsStats(durationsMs: readonly number[]): LatencyMsStats {
  if (durationsMs.length === 0) {
    return {
      min: null,
      max: null,
      avg: null,
      p50: null,
      p95: null,
      sampleCount: 0,
    };
  }

  let min = durationsMs[0]!;
  let max = durationsMs[0]!;
  let sum = 0;

  for (const duration of durationsMs) {
    min = Math.min(min, duration);
    max = Math.max(max, duration);
    sum += duration;
  }

  const sorted = [...durationsMs].sort((left, right) => left - right);

  return {
    min: roundLatencyMs(min),
    max: roundLatencyMs(max),
    avg: roundLatencyMs(sum / durationsMs.length),
    p50: roundLatencyMs(computePercentile(sorted, 50)),
    p95: roundLatencyMs(computePercentile(sorted, 95)),
    sampleCount: durationsMs.length,
  };
}

export function computeQueryLatencyMsStats(runs: readonly number[]): QueryLatencyMsStats {
  const stats = computeLatencyMsStats(runs);

  return {
    ...stats,
    runs: runs.map(roundLatencyMs),
  };
}

/** @deprecated Pre-candidate-generation derived estimate kept for historical comparison tests. */
export function computeJobsScoredForQuery(
  openJobsInCorpus: number,
  fallbackActivated: boolean,
): number {
  return openJobsInCorpus * (fallbackActivated ? 2 : 1);
}

export function computeJobsScoredSummary(input: {
  jobsScoredPerQuery: readonly number[];
  executionCount: number;
}): JobsScoredSummary {
  if (input.jobsScoredPerQuery.length === 0) {
    return {
      total: 0,
      minPerQuery: 0,
      maxPerQuery: 0,
      avgPerQuery: 0,
      derivationNote: JOBS_SCORED_INSTRUMENTATION_NOTE,
    };
  }

  let minPerQuery = input.jobsScoredPerQuery[0]!;
  let maxPerQuery = input.jobsScoredPerQuery[0]!;
  let sumPerQuery = 0;

  for (const jobsScored of input.jobsScoredPerQuery) {
    minPerQuery = Math.min(minPerQuery, jobsScored);
    maxPerQuery = Math.max(maxPerQuery, jobsScored);
    sumPerQuery += jobsScored;
  }

  return {
    total: sumPerQuery * input.executionCount,
    minPerQuery,
    maxPerQuery,
    avgPerQuery: sumPerQuery / input.jobsScoredPerQuery.length,
    derivationNote: JOBS_SCORED_INSTRUMENTATION_NOTE,
  };
}

export function computeCandidateFilterTierUsage(
  diagnostics: readonly SearchPerformanceQueryDiagnostics[],
): CandidateFilterTierSummary {
  const usage: CandidateFilterTierSummary = {
    A: 0,
    B: 0,
    C: 0,
    full_corpus: 0,
  };

  for (const diagnostic of diagnostics) {
    usage[diagnostic.candidateFilterTier] += 1;
  }

  return usage;
}

export function computeSegmentTimingsSummary(input: {
  timingsMs: readonly SearchExecutionTimingsMs[];
}): SearchPerformanceSegmentTimingsSummary {
  const candidateCountMs: number[] = [];
  const candidateFetchMs: number[] = [];
  const scoringMs: number[] = [];
  const classificationMs: number[] = [];

  for (const timings of input.timingsMs) {
    candidateCountMs.push(timings.candidateCountMs);
    candidateFetchMs.push(timings.candidateFetchMs);
    scoringMs.push(timings.scoringMs);
    classificationMs.push(timings.classificationMs);
  }

  return {
    candidateCountMs: computeLatencyMsStats(candidateCountMs),
    candidateFetchMs: computeLatencyMsStats(candidateFetchMs),
    scoringMs: computeLatencyMsStats(scoringMs),
    classificationMs: computeLatencyMsStats(classificationMs),
  };
}

export function toQueryMatchGrouping(
  matchGrouping: SearchPerformanceMatchGroupingSource | undefined,
): SearchPerformanceQueryMatchGrouping {
  return {
    strictMatchCount: matchGrouping?.strictMatchCount ?? 0,
    relatedMatchCount: matchGrouping?.relatedMatchCount ?? 0,
    fallbackMatchCount: matchGrouping?.fallbackMatchCount ?? 0,
    fallbackActivated: matchGrouping?.fallbackActivated ?? false,
  };
}
