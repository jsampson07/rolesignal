import type { QueryIntentV2, SearchQueryIntentMeta } from "../search.types.js";

export const AUDIT_REPORT_SCHEMA_VERSION = 2 as const;

/** Binary by default; 2 = highly relevant. Metrics treat relevance >= 1 as relevant. */
export type RelevanceGrade = 0 | 1 | 2;

export type AuditMode = "fixtures" | "live";

export type AuditOutputFormat = "json" | "md" | "both";

export type FalsePositiveCategory =
  | "role_family_conflict"
  | "role_specialization_conflict"
  | "seniority_mismatch"
  | "generic_swe_flood"
  | "missing_specialization_alignment"
  | "experience_requirement_mismatch"
  | "weak_entry_evidence"
  | "support_or_customer_success"
  | "non_swe_engineering_discipline"
  | "unclassified";

export type AuditParsedIntentSummary = {
  roleFamilyIntent: QueryIntentV2["roleFamilyIntent"];
  specializationIntent: QueryIntentV2["specializationIntent"];
  queryShape: QueryIntentV2["queryShape"];
  wantsEntryLevel: boolean;
  wantsExplicitNewGrad: boolean;
  explicitlyWantsSeniorPlus: boolean;
  wantsManagement: boolean;
  explicitlyWantsSales: boolean;
  requiresSpecializationAlignment: boolean;
  requiresStrictSoftwareEngineeringAlignment: boolean;
};

export type AuditResultItem = {
  rank: number;
  title: string;
  company?: string;
  companySlug?: string;
  roleFamily: string | null;
  seniority: string | null;
  score: number;
  matchedSignals: string[];
  penalties: string[];
};

export type AuditFalsePositive = {
  rank: number;
  title: string;
  category: FalsePositiveCategory;
  reason: string;
};

export type QueryLabeledJudgment = {
  rank: number;
  title: string;
  relevance: RelevanceGrade;
  reason: string;
  explicitlyLabeled: boolean;
};

export type QueryLabeledMetrics = {
  precisionAt5: number;
  precisionAt10: number;
  falsePositiveRateAt10: number;
  relevantInTop1: boolean;
  firstRelevantRank: number | null;
  mrr: number;
  labeledTitlesInTopK: number;
  unlabeledTitlesInTopK: number;
  totalExplicitJudgments: number;
  labeledJudgments: QueryLabeledJudgment[];
};

export type AuditQueryResult = {
  id: string;
  query: string;
  parsedIntent: SearchQueryIntentMeta | null;
  parsedIntentSummary: AuditParsedIntentSummary;
  totalMatches: number;
  topK: AuditResultItem[];
  falsePositives: AuditFalsePositive[];
  labeledMetrics?: QueryLabeledMetrics;
};

export type CrossQueryPairAnalysis = {
  leftQueryId: string;
  rightQueryId: string;
  leftQuery: string;
  rightQuery: string;
  topKOverlapJaccard: number;
  titlesOnlyInRight: string[];
  titlesOnlyInLeft: string[];
  subsetViolation: boolean;
  subsetViolationTitles: string[];
};

export type MonotonicityCheck = {
  broadQueryId: string;
  specializedQueryId: string;
  broadTotalMatches: number;
  specializedTotalMatches: number;
  passed: boolean;
};

export type FalsePositiveSummary = {
  totalFlagged: number;
  byCategory: Partial<Record<FalsePositiveCategory, number>>;
  examples: AuditFalsePositive[];
};

export type CrossQueryAnalysis = {
  pairAnalyses: CrossQueryPairAnalysis[];
  monotonicityChecks: MonotonicityCheck[];
};

/** Reserved for future before/after diff support. Not populated in v1. */
export type ReportComparison = {
  baselineGeneratedAt: string;
  queryCountDelta?: number;
  totalMatchesDeltaByQueryId?: Record<string, number>;
};

export type LabeledMetrics = {
  labeledQueryCount: number;
  unlabeledQueryCount: number;
  totalExplicitJudgments: number;
  meanPrecisionAt5: number;
  meanPrecisionAt10: number;
  meanFalsePositiveRateAt10: number;
  relevantInTop1Rate: number;
  meanMrr: number;
  perQuery: Record<string, QueryLabeledMetrics>;
};

export type AuditReportOptions = {
  topK: number;
  companySlugs?: string[];
};

export type AuditCorpusSummary = {
  jobCount: number;
  companyCount?: number;
  source: string;
  sortParityNote?: string;
};

export type AuditReport = {
  schemaVersion: typeof AUDIT_REPORT_SCHEMA_VERSION;
  generatedAt: string;
  mode: AuditMode;
  options: AuditReportOptions;
  corpus: AuditCorpusSummary;
  queries: AuditQueryResult[];
  crossQuery: CrossQueryAnalysis;
  falsePositiveSummary: FalsePositiveSummary;
  labeledMetrics?: LabeledMetrics;
  comparison?: ReportComparison;
};

export type RunSearchAuditOptions = {
  mode: AuditMode;
  topK: number;
  companySlugs?: string[];
};
