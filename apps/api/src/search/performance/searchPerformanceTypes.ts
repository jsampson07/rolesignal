import type { SearchMatchGroupingMeta } from "../search.types.js";

export const SEARCH_PERFORMANCE_REPORT_SCHEMA_VERSION = 1 as const;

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
  /** Derived from fallback activation; not an instrumented counter. */
  derivationNote: string;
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

export type SearchPerformanceQueryResult = {
  id: string;
  query: string;
  latencyMs: QueryLatencyMsStats;
  jobsFetched: number;
  jobsScored: number;
  fallbackActivated: boolean;
  totalMatches: number;
  matchGrouping: SearchPerformanceQueryMatchGrouping;
};

export type SearchPerformanceReportSummary = {
  latencyMs: LatencyMsStats;
  jobsScored: JobsScoredSummary;
  fallbackActivatedQueryCount: number;
  benchmarkExecutionCount: number;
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
