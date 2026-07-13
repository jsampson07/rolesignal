import type { SearchMatchGroupingMeta } from "../search.types.js";
import type { CandidateFilterTier, SearchExecutionTimingsMs } from "../searchCandidate.types.js";

export const SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION = 3 as const;

export type SearchPerformanceMode = "live" | "fixtures";

export type SearchPerformanceOutputFormat = "json" | "md" | "both";

export type RunSearchPerformanceBenchmarkOptions = {
  mode: SearchPerformanceMode;
  iterations: number;
  warmup: boolean;
  companySlugs?: string[];
  now?: Date;
};

export type LatencyMsStats = {
  min: number | null;
  max: number | null;
  avg: number | null;
  p50: number | null;
  p95: number | null;
  sampleCount: number;
};

export type QueryLatencyMsStats = LatencyMsStats & {
  runs: number[];
};

export type JobsScoredSummary = {
  total: number;
  minPerQuery: number;
  maxPerQuery: number;
  avgPerQuery: number;
  derivationNote: string;
};

export type CandidateFilterTierSummary = {
  A: number;
  B: number;
  C: number;
  full_corpus: number;
};

export type SearchPerformanceEnvironment = {
  nodeVersion: string;
  platform: string;
  databaseConfigured: boolean;
};

export type SearchPerformanceQuerySetMeta = {
  id: string;
  source: string;
  queryCount: number;
};

export type SearchPerformanceCorpus = {
  openJobs: number;
  companyCount?: number;
  source: string;
  note?: string;
};

export type SearchPerformanceReportOptions = {
  mode: SearchPerformanceMode;
  iterations: number;
  warmup: boolean;
  companySlugs?: string[];
};

export type SearchPerformanceQueryMatchGrouping = {
  strictMatchCount: number;
  relatedMatchCount: number;
  fallbackMatchCount: number;
  fallbackActivated: boolean;
};

export type SearchPerformanceQueryDiagnostics = {
  openCorpusCount: number;
  candidateCount: number;
  jobsScored: number;
  candidateFilterTier: CandidateFilterTier;
  performanceRecallFallbackUsed: boolean;
  productFallbackScoringPass: boolean;
  scoringPassCount: number;
  timingsMs: SearchExecutionTimingsMs;
};

export type SearchPerformanceSegmentTimingsSummary = {
  candidateCountMs: LatencyMsStats;
  candidateFetchMs: LatencyMsStats;
  scoringMs: LatencyMsStats;
  classificationMs: LatencyMsStats;
};

export type SearchPerformanceQueryResult = {
  id: string;
  query: string;
  latencyMs: QueryLatencyMsStats;
  openCorpusCount: number;
  jobsFetched: number;
  jobsScored: number;
  fallbackActivated: boolean;
  totalMatches: number;
  matchGrouping: SearchPerformanceQueryMatchGrouping;
  diagnostics: SearchPerformanceQueryDiagnostics;
};

export type SearchPerformanceReportSummary = {
  latencyMs: LatencyMsStats;
  segmentTimingsMs: SearchPerformanceSegmentTimingsSummary;
  jobsScored: JobsScoredSummary;
  fallbackActivatedQueryCount: number;
  benchmarkExecutionCount: number;
  candidateFilterTierUsage: CandidateFilterTierSummary;
  performanceRecallFallbackQueryCount: number;
};

export type SearchPerformanceReport = {
  schemaVersion: typeof SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION;
  generatedAt: string;
  environment: SearchPerformanceEnvironment;
  options: SearchPerformanceReportOptions;
  querySet: SearchPerformanceQuerySetMeta;
  corpus: SearchPerformanceCorpus;
  summary: SearchPerformanceReportSummary;
  queries: SearchPerformanceQueryResult[];
  methodologyNote: string;
};

export type SearchPerformanceMatchGroupingSource = Pick<
  SearchMatchGroupingMeta,
  | "strictMatchCount"
  | "relatedMatchCount"
  | "fallbackMatchCount"
  | "fallbackActivated"
>;

export type SearchPerformanceInstrumentation = SearchPerformanceQueryDiagnostics;
