import { jobRepository, type JobWithCompany } from "../repositories/job.repository.js";
import {
  buildFallbackUnionIntent,
  buildSearchCandidateFilter,
} from "./buildSearchCandidateFilter.js";
import { buildFallbackPlan, isFallbackEligible } from "./deriveFallbackSearch.js";
import type {
  CandidateFilterTier,
  SearchExecutionDiagnostics,
} from "./searchCandidate.types.js";
import { DEFAULT_MIN_CANDIDATES } from "./searchCandidate.types.js";
import type { QueryIntentV2 } from "./search.types.js";

export type ResolveSearchCandidatesInput = {
  parsedIntent: QueryIntentV2;
  companySlugs?: string[];
  minCandidates?: number;
};

type ResolveSearchCandidatesResult = {
  jobs: JobWithCompany[];
  diagnostics: Omit<
    SearchExecutionDiagnostics,
    "jobsScored" | "productFallbackScoringPass" | "scoringPassCount"
  >;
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

async function loadFullOpenCorpus(
  companySlugs: string[] | undefined,
  openCorpusCount: number,
): Promise<ResolveSearchCandidatesResult> {
  const jobs = await jobRepository.findOpenWithCompany(
    companySlugs ? { companySlugs } : undefined,
  );

  return {
    jobs,
    diagnostics: {
      openCorpusCount,
      candidateCount: jobs.length,
      candidateFilterTier: "full_corpus",
      performanceRecallFallbackUsed: true,
    },
  };
}

export async function resolveSearchCandidates(
  input: ResolveSearchCandidatesInput,
): Promise<ResolveSearchCandidatesResult> {
  const minCandidates = input.minCandidates ?? DEFAULT_MIN_CANDIDATES;
  const companySlugs =
    input.companySlugs && input.companySlugs.length > 0 ? input.companySlugs : undefined;
  const unionIntent = buildUnionIntent(input.parsedIntent);

  const openCorpusCount = await jobRepository.countOpenJobs(
    companySlugs ? { companySlugs } : undefined,
  );

  for (const tier of FILTER_TIERS) {
    const filter = buildSearchCandidateFilter({
      intent: input.parsedIntent,
      tier,
      companySlugs,
      unionIntent,
    });

    const candidateCount = await jobRepository.countOpenSearchCandidates(filter.where);

    if (candidateCount < minCandidates && tier !== "C") {
      continue;
    }

    if (candidateCount < minCandidates) {
      return loadFullOpenCorpus(companySlugs, openCorpusCount);
    }

    const usedFullCorpus = openCorpusCount > 0 && candidateCount >= openCorpusCount;
    if (usedFullCorpus) {
      return loadFullOpenCorpus(companySlugs, openCorpusCount);
    }

    const jobs = await jobRepository.findOpenSearchCandidates(filter.where);

    return {
      jobs,
      diagnostics: {
        openCorpusCount,
        candidateCount,
        candidateFilterTier: tier,
        performanceRecallFallbackUsed: false,
      },
    };
  }

  return loadFullOpenCorpus(companySlugs, openCorpusCount);
}

export function buildSearchExecutionDiagnostics(input: {
  candidateDiagnostics: ResolveSearchCandidatesResult["diagnostics"];
  productFallbackScoringPass: boolean;
}): SearchExecutionDiagnostics {
  const scoringPassCount = input.productFallbackScoringPass ? 2 : 1;

  return {
    ...input.candidateDiagnostics,
    productFallbackScoringPass: input.productFallbackScoringPass,
    scoringPassCount,
    jobsScored: input.candidateDiagnostics.candidateCount * scoringPassCount,
  };
}
