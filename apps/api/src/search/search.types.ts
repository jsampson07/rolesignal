import type { JobResponse } from "../types/job.types.js";

export const SENIORITY_TARGETS = [
  "entry",
  "junior",
  "associate",
  "senior",
  "staff",
  "principal",
  "manager",
  "director",
] as const;

export type SeniorityTarget = (typeof SENIORITY_TARGETS)[number];

export const ENTRY_TITLE_SIGNAL_STRENGTHS = ["explicit", "inferred"] as const;

export type EntryTitleSignalStrength = (typeof ENTRY_TITLE_SIGNAL_STRENGTHS)[number];

export type EntryTitleSignalMatch = {
  phrase: string;
  strength: EntryTitleSignalStrength;
  label: string;
};

export type QueryIntent = {
  /** Broad engineering role-family signal from standalone engineer/engineering tokens. */
  wantsBroadEngineering: boolean;
  /** Explicit software-engineer title/alias intent (software engineer, swe, etc.). */
  wantsExplicitSoftwareEngineerTitle: boolean;
  wantsSoftwareEngineering: boolean;
  wantsEntryLevel: boolean;
  wantsExplicitNewGrad: boolean;
  explicitlyWantsSeniorPlus: boolean;
  explicitlyWantsSales: boolean;
  wantsSeniorIc: boolean;
  wantsManagement: boolean;
  isBroadCategoryQuery: boolean;
  isTitleOrSeniorityOnlyQuery: boolean;
  explicitSeniorityTargets: readonly SeniorityTarget[];
  requestedSkills: readonly string[];
};

export type QueryShape = "compound" | "broad_category" | "title_seniority_only";

export type RoleFamilyIntent =
  | "software_engineering"
  | "sales"
  | "data"
  | "engineering_management"
  | null;

export type SpecializationIntent =
  | "backend"
  | "frontend"
  | "fullstack"
  | "platform"
  | "data"
  | "security"
  | "ai"
  | null;

export type SpecializationAlignmentStrictness = "relaxed" | "standard" | "strict";

/** Structured query intent with derived fields for scoring and tests. */
export type QueryIntentV2 = QueryIntent & {
  normalizedQuery: string;
  queryWithoutSkills: string;
  primaryRolePhrase: string | null;
  titlePhraseQuery: string;
  fullTitleQuery: string;
  hasTitleSpecialization: boolean;
  meaningfulTokens: readonly string[];
  queryShape: QueryShape;
  roleFamilyIntent: RoleFamilyIntent;
  specializationIntent: SpecializationIntent;
  /** True when query targets backend, frontend, or full-stack software specialization. */
  requiresSpecializationAlignment: boolean;
  /** How strictly specialization evidence is enforced; null when not a software specialization query. */
  specializationAlignmentStrictness: SpecializationAlignmentStrictness | null;
  /**
   * Compound software-specialized queries require SWE title alignment and apply
   * role-family conflict gating. False for broad category queries like "engineering"
   * or bare "backend".
   */
  requiresStrictSoftwareEngineeringAlignment: boolean;
  disallowedSenioritySignals: readonly SeniorityTarget[];
};

export type JobForScoring = {
  title: string;
  description: string | null;
  roleFamily: string | null;
  seniority: string | null;
  location: string | null;
  skills: string[];
  experienceMinYears?: number | null;
  experienceMaxYears?: number | null;
  experienceRequirementText?: string | null;
  experienceConfidence?: string | null;
};

export type JobScoreResult = {
  score: number;
  matchedSignals: string[];
  penalties: string[];
};

export type MatchTier = "strong" | "good" | "possible" | "weak";

export type MatchCategory = "strict" | "related" | "broader_fallback";

export type SearchResultItem = {
  job: JobResponse;
  score: number;
  matchedSignals: string[];
  penalties: string[];
  matchTier: MatchTier;
  matchCategory: MatchCategory;
  isFallbackMatch: boolean;
};

export type SearchMatchGroupingMeta = {
  strictMatchCount: number;
  relatedMatchCount: number;
  fallbackMatchCount: number;
  fallbackActivated: boolean;
  fallbackReason: string | null;
  fallbackDetail: string | null;
};

export type SearchQueryIntentChip = {
  value: string;
  label: string;
};

export type SearchQueryIntentMeta = {
  roleFamily: SearchQueryIntentChip | null;
  specialization: SearchQueryIntentChip | null;
  seniority: SearchQueryIntentChip[];
  requestedSkills: SearchQueryIntentChip[];
  titlePhrase: string | null;
  hasTitleSpecialization: boolean;
};

export type SearchResponseMeta = {
  /** Total filtered matches across all pages. */
  resultCount: number;
  totalMatches: number;
  returnedCount: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  searchedCompanySlugs?: string[];
  searchedCompanyCount?: number;
  queryIntent?: SearchQueryIntentMeta;
  matchGrouping?: SearchMatchGroupingMeta;
};

export type SearchPaginationMode =
  | { mode: "paginated"; limit: number; offset: number }
  | { mode: "all" };

export type SearchResponse = {
  query: string;
  companySlugs?: string[];
  results: SearchResultItem[];
  meta: SearchResponseMeta;
};
