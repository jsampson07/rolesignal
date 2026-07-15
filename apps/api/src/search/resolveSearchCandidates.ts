import { performance } from "node:perf_hooks";

import {
  jobRepository,
  type JobSearchCandidateWithCompany,
  type JobWithCompany,
} from "../repositories/job.repository.js";
import {
  buildFallbackUnionIntent,
  buildSearchCandidateFilter,
} from "./buildSearchCandidateFilter.js";
import { buildFallbackPlan, isFallbackEligible } from "./deriveFallbackSearch.js";
import type {
  CandidateFilterTier,
  SearchExecutionDiagnostics,
  SearchExecutionTimingsMs,
} from "./searchCandidate.types.js";
import { DEFAULT_MIN_CANDIDATES } from "./searchCandidate.types.js";
import type { QueryIntentV2 } from "./search.types.js";

export type SearchCandidateJob = JobSearchCandidateWithCompany | JobWithCompany;

export type ResolveSearchCandidatesInput = {
  parsedIntent: QueryIntentV2;
  companySlugs?: string[];
  excludeJobIds?: string[];
  minCandidates?: number;
};

type ResolveSearchCandidatesResult = {
  jobs: SearchCandidateJob[];
  diagnostics: Omit<
    SearchExecutionDiagnostics,
    "jobsScored" | "productFallbackScoringPass" | "scoringPassCount" | "timingsMs"
  > & {
    timingsMs: Pick<SearchExecutionTimingsMs, "candidateCountMs" | "candidateFetchMs">;
  };
};

const FILTER_TIERS = ["A", "B", "C"] as const satisfies readonly Exclude<
  CandidateFilterTier,
  "full_corpus"
>[];

function buildUnionIntent(parsedIntent: QueryIntentV2): QueryIntentV2 | undefined {
  if (!isFallbackEligible(parsedIntent)) {
    return undefined;
  }

  const fallbackPlan = buildFallbackPlan(parsedIntent);
  if (fallbackPlan === null) {
    return undefined;
  }

  return buildFallbackUnionIntent(fallbackPlan.fallbackQuery);
}

function elapsedMs(startedAt: number): number {
  return performance.now() - startedAt;
}

function openJobFilterOptions(
  companySlugs: string[] | undefined,
  excludeJobIds: string[] | undefined,
): { companySlugs?: string[]; excludeJobIds?: string[] } | undefined {
  const options: { companySlugs?: string[]; excludeJobIds?: string[] } = {};
  if (companySlugs && companySlugs.length > 0) {
    options.companySlugs = companySlugs;
  }
  if (excludeJobIds && excludeJobIds.length > 0) {
    options.excludeJobIds = excludeJobIds;
  }

  return options.companySlugs !== undefined || options.excludeJobIds !== undefined
    ? options
    : undefined;
}

async function loadFullOpenCorpus(
  companySlugs: string[] | undefined,
  excludeJobIds: string[] | undefined,
  openCorpusCount: number,
  timingsMs: Pick<SearchExecutionTimingsMs, "candidateCountMs" | "candidateFetchMs">,
): Promise<ResolveSearchCandidatesResult> {
  const fetchStartedAt = performance.now();
  const jobs = await jobRepository.findOpenWithCompany(
    openJobFilterOptions(companySlugs, excludeJobIds),
  );
  timingsMs.candidateFetchMs += elapsedMs(fetchStartedAt);

  return {
    jobs,
    diagnostics: {
      openCorpusCount,
      candidateCount: jobs.length,
      candidateFilterTier: "full_corpus",
      performanceRecallFallbackUsed: true,
      timingsMs,
    },
  };
}

export async function resolveSearchCandidates(
  input: ResolveSearchCandidatesInput,
): Promise<ResolveSearchCandidatesResult> {
  const minCandidates = input.minCandidates ?? DEFAULT_MIN_CANDIDATES;
  const companySlugs =
    input.companySlugs && input.companySlugs.length > 0 ? input.companySlugs : undefined;
  const excludeJobIds =
    input.excludeJobIds && input.excludeJobIds.length > 0 ? input.excludeJobIds : undefined;
  const unionIntent = buildUnionIntent(input.parsedIntent);
  const timingsMs = {
    candidateCountMs: 0,
    candidateFetchMs: 0,
  };

  const openCorpusStartedAt = performance.now();
  const openCorpusCount = await jobRepository.countOpenJobs(
    openJobFilterOptions(companySlugs, excludeJobIds),
  );
  timingsMs.candidateCountMs += elapsedMs(openCorpusStartedAt);

  for (const tier of FILTER_TIERS) {
    const filter = buildSearchCandidateFilter({
      intent: input.parsedIntent,
      tier,
      companySlugs,
      unionIntent,
      excludeJobIds,
    });

    const candidateCountStartedAt = performance.now();
    const candidateCount = await jobRepository.countOpenSearchCandidates(filter.where);
    timingsMs.candidateCountMs += elapsedMs(candidateCountStartedAt);

    if (candidateCount < minCandidates && tier !== "C") {
      continue;
    }

    if (candidateCount < minCandidates) {
      return loadFullOpenCorpus(companySlugs, excludeJobIds, openCorpusCount, timingsMs);
    }

    const usedFullCorpus = openCorpusCount > 0 && candidateCount >= openCorpusCount;
    if (usedFullCorpus) {
      return loadFullOpenCorpus(companySlugs, excludeJobIds, openCorpusCount, timingsMs);
    }

    const fetchStartedAt = performance.now();
    const jobs = await jobRepository.findOpenSearchCandidatesForScoring(filter.where);
    timingsMs.candidateFetchMs += elapsedMs(fetchStartedAt);

    return {
      jobs,
      diagnostics: {
        openCorpusCount,
        candidateCount,
        candidateFilterTier: tier,
        performanceRecallFallbackUsed: false,
        timingsMs,
      },
    };
  }

  return loadFullOpenCorpus(companySlugs, excludeJobIds, openCorpusCount, timingsMs);
}

export function buildSearchExecutionDiagnostics(input: {
  candidateDiagnostics: ResolveSearchCandidatesResult["diagnostics"];
  productFallbackScoringPass: boolean;
  scoringMs: number;
  classificationMs: number;
}): SearchExecutionDiagnostics {
  const scoringPassCount = input.productFallbackScoringPass ? 2 : 1;

  return {
    ...input.candidateDiagnostics,
    productFallbackScoringPass: input.productFallbackScoringPass,
    scoringPassCount,
    jobsScored: input.candidateDiagnostics.candidateCount * scoringPassCount,
    timingsMs: {
      candidateCountMs: input.candidateDiagnostics.timingsMs.candidateCountMs,
      candidateFetchMs: input.candidateDiagnostics.timingsMs.candidateFetchMs,
      scoringMs: input.scoringMs,
      classificationMs: input.classificationMs,
    },
  };
}
