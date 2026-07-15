import type { Prisma } from "@prisma/client";

import type { QueryIntentV2 } from "./search.types.js";

export type CandidateFilterTier = "A" | "B" | "C" | "full_corpus";

/** Tunable minimum candidate count before widening to the next tier. */
export const DEFAULT_MIN_CANDIDATES = 50;

export type BuildSearchCandidateFilterInput = {
  intent: QueryIntentV2;
  tier: Exclude<CandidateFilterTier, "full_corpus">;
  companySlugs?: string[];
  /** When product fallback is eligible, union recall conditions from this intent. */
  unionIntent?: QueryIntentV2;
  /** Job IDs to exclude (e.g. jobs the user has marked as applied). */
  excludeJobIds?: string[];
};

export type SearchCandidateFilterResult = {
  where: Prisma.JobWhereInput;
  tier: Exclude<CandidateFilterTier, "full_corpus">;
};

export type SearchExecutionTimingsMs = {
  candidateCountMs: number;
  candidateFetchMs: number;
  scoringMs: number;
  classificationMs: number;
};

export type SearchExecutionDiagnostics = {
  openCorpusCount: number;
  candidateCount: number;
  jobsScored: number;
  candidateFilterTier: CandidateFilterTier;
  performanceRecallFallbackUsed: boolean;
  productFallbackScoringPass: boolean;
  scoringPassCount: number;
  timingsMs: SearchExecutionTimingsMs;
};

export type JobCandidateMatchFields = {
  title: string;
  description: string | null;
  roleFamily: string | null;
  seniority: string | null;
  skills: string[];
};
