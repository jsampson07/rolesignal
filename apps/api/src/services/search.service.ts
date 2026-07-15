import { performance } from "node:perf_hooks";

import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
import { appliedJobsService } from "./applied-jobs.service.js";
import { buildSearchQueryIntentMeta } from "../search/buildSearchQueryIntentMeta.js";
import {
  classifyMatchTier,
  classifyPrimaryMatchCategory,
  compareMatchCategoryOrder,
} from "../search/classifyMatchPresentation.js";
import {
  buildActiveMatchGrouping,
  buildFallbackPlan,
  buildInactiveMatchGrouping,
} from "../search/deriveFallbackSearch.js";
import { DEFAULT_SEARCH_LIMIT } from "../search/parseSearchPagination.js";
import { buildQuerySearchText } from "../search/normalize.js";
import { parseQueryIntent } from "../search/parseQueryIntent.js";
import { filterRelevantResults } from "../search/relevance.js";
import {
  buildSearchExecutionDiagnostics,
  resolveSearchCandidates,
  type SearchCandidateJob,
} from "../search/resolveSearchCandidates.js";
import { scoreJob } from "../search/scoreJob.js";
import type { SearchExecutionDiagnostics } from "../search/searchCandidate.types.js";
import type {
  JobForScoring,
  JobScoreResult,
  MatchCategory,
  QueryIntentV2,
  SearchMatchGroupingMeta,
  SearchPaginationMode,
  SearchQueryIntentMeta,
  SearchResponse,
  SearchResponseMeta,
  SearchResultItem,
} from "../search/search.types.js";

type ScoredSearchResult = JobScoreResult & {
  job: ReturnType<typeof toJobResponse>;
};

export type SearchServiceOptions = {
  companySlugs?: string[];
  pagination?: SearchPaginationMode;
  includeDiagnostics?: boolean;
  userId?: string;
  excludeJobIds?: string[];
};

export type SearchServiceBenchmarkResult = {
  response: SearchResponse;
  diagnostics: SearchExecutionDiagnostics;
};

function elapsedMs(startedAt: number): number {
  return performance.now() - startedAt;
}

function fullTitleMatchRank(matchedSignals: readonly string[]): number {
  if (matchedSignals.includes("exact full title match")) {
    return 3;
  }
  if (matchedSignals.includes("near-exact full title prefix match")) {
    return 2;
  }
  if (matchedSignals.includes("base role title match")) {
    return 1;
  }
  return 0;
}

function compareRankedResults(left: ScoredSearchResult, right: ScoredSearchResult): number {
  if (right.score !== left.score) {
    return right.score - left.score;
  }

  const fullTitleRankDiff =
    fullTitleMatchRank(right.matchedSignals) - fullTitleMatchRank(left.matchedSignals);
  if (fullTitleRankDiff !== 0) {
    return fullTitleRankDiff;
  }

  return left.job.title.localeCompare(right.job.title);
}

function comparePresentedResults(left: SearchResultItem, right: SearchResultItem): number {
  const categoryOrder = compareMatchCategoryOrder(left.matchCategory, right.matchCategory);
  if (categoryOrder !== 0) {
    return categoryOrder;
  }

  return compareRankedResults(left, right);
}

function toJobForScoring(job: SearchCandidateJob): JobForScoring {
  return {
    title: job.title,
    description: job.description,
    roleFamily: job.roleFamily,
    seniority: job.seniority,
    location: job.location,
    skills: job.skills,
    experienceMinYears: job.experienceMinYears,
    experienceMaxYears: job.experienceMaxYears,
    experienceRequirementText: job.experienceRequirementText,
    experienceConfidence: job.experienceConfidence,
  };
}

function scoreJobsForQuery(
  jobs: SearchCandidateJob[],
  normalizedQuery: string,
  parsedIntent?: QueryIntentV2,
): ScoredSearchResult[] {
  return jobs
    .map((job) => {
      const scoring = scoreJob(normalizedQuery, toJobForScoring(job), parsedIntent);

      return {
        job: toJobResponse(job),
        score: scoring.score,
        matchedSignals: scoring.matchedSignals,
        penalties: scoring.penalties,
      };
    })
    .sort(compareRankedResults);
}

function presentPrimaryResults(
  results: ScoredSearchResult[],
  parsedIntent: QueryIntentV2,
): SearchResultItem[] {
  const relevantResults = filterRelevantResults(results);

  return relevantResults
    .map((result) => ({
      ...result,
      matchTier: classifyMatchTier(result.score),
      matchCategory: classifyPrimaryMatchCategory(
        parsedIntent,
        result.matchedSignals,
        result.penalties,
      ),
      isFallbackMatch: false,
    }))
    .sort(comparePresentedResults);
}

function presentFallbackResults(results: ScoredSearchResult[]): SearchResultItem[] {
  return filterRelevantResults(results)
    .map((result) => ({
      ...result,
      matchTier: classifyMatchTier(result.score),
      matchCategory: "broader_fallback" as const,
      isFallbackMatch: true,
    }))
    .sort(compareRankedResults);
}

function countByCategory(
  results: readonly SearchResultItem[],
  category: MatchCategory,
): number {
  return results.filter((result) => result.matchCategory === category).length;
}

function buildSearchResults(
  jobs: SearchCandidateJob[],
  normalizedQuery: string,
  parsedIntent: QueryIntentV2,
): {
  results: SearchResultItem[];
  matchGrouping: SearchMatchGroupingMeta;
  productFallbackScoringPass: boolean;
  scoringMs: number;
  classificationMs: number;
} {
  let scoringMs = 0;
  let classificationMs = 0;

  let scoringStartedAt = performance.now();
  const primaryScored = scoreJobsForQuery(jobs, normalizedQuery, parsedIntent);
  scoringMs += elapsedMs(scoringStartedAt);

  let classificationStartedAt = performance.now();
  const primaryResults = presentPrimaryResults(primaryScored, parsedIntent);
  classificationMs += elapsedMs(classificationStartedAt);

  const strictMatchCount = countByCategory(primaryResults, "strict");
  const relatedMatchCount = countByCategory(primaryResults, "related");

  if (strictMatchCount + relatedMatchCount > 0) {
    return {
      results: primaryResults,
      matchGrouping: buildInactiveMatchGrouping(strictMatchCount, relatedMatchCount),
      productFallbackScoringPass: false,
      scoringMs,
      classificationMs,
    };
  }

  const fallbackPlan = buildFallbackPlan(parsedIntent);
  if (fallbackPlan === null) {
    return {
      results: primaryResults,
      matchGrouping: buildInactiveMatchGrouping(0, 0),
      productFallbackScoringPass: false,
      scoringMs,
      classificationMs,
    };
  }

  const fallbackNormalizedQuery = buildQuerySearchText(fallbackPlan.fallbackQuery);

  scoringStartedAt = performance.now();
  const fallbackScored = scoreJobsForQuery(jobs, fallbackNormalizedQuery);
  scoringMs += elapsedMs(scoringStartedAt);

  classificationStartedAt = performance.now();
  const fallbackResults = presentFallbackResults(fallbackScored);
  classificationMs += elapsedMs(classificationStartedAt);

  return {
    results: fallbackResults,
    matchGrouping: buildActiveMatchGrouping(
      fallbackResults.length,
      fallbackPlan.matchGrouping.fallbackReason,
      fallbackPlan.matchGrouping.fallbackDetail,
    ),
    productFallbackScoringPass: true,
    scoringMs,
    classificationMs,
  };
}

function buildCompanyMeta(companySlugs: string[] | undefined): Pick<
  SearchResponseMeta,
  "searchedCompanySlugs" | "searchedCompanyCount"
> {
  if (companySlugs === undefined || companySlugs.length === 0) {
    return {};
  }

  return {
    searchedCompanySlugs: companySlugs,
    searchedCompanyCount: companySlugs.length,
  };
}

function buildSearchResponseMeta(
  totalMatches: number,
  pagination: { limit: number; offset: number },
  returnedCount: number,
  companySlugs: string[] | undefined,
  queryIntent?: SearchQueryIntentMeta,
  matchGrouping?: SearchMatchGroupingMeta,
): SearchResponseMeta {
  return {
    resultCount: totalMatches,
    totalMatches,
    returnedCount,
    limit: pagination.limit,
    offset: pagination.offset,
    hasMore: pagination.offset + returnedCount < totalMatches,
    ...buildCompanyMeta(companySlugs),
    ...(queryIntent !== undefined ? { queryIntent } : {}),
    ...(matchGrouping !== undefined ? { matchGrouping } : {}),
  };
}

export function paginateSearchResponse(
  response: SearchResponse,
  pagination: { limit: number; offset: number },
): SearchResponse {
  const totalMatches = response.meta.totalMatches;
  const pageResults = response.results.slice(
    pagination.offset,
    pagination.offset + pagination.limit,
  );

  return {
    ...response,
    results: pageResults,
    meta: buildSearchResponseMeta(
      totalMatches,
      pagination,
      pageResults.length,
      response.companySlugs,
      response.meta.queryIntent,
      response.meta.matchGrouping,
    ),
  };
}

async function loadJobsForSearch(input: {
  parsedIntent: QueryIntentV2;
  companySlugs: string[] | undefined;
  excludeJobIds: string[] | undefined;
  useCandidateGeneration: boolean;
}): Promise<{
  jobs: SearchCandidateJob[];
  candidateDiagnostics: Omit<
    SearchExecutionDiagnostics,
    "jobsScored" | "productFallbackScoringPass" | "scoringPassCount" | "timingsMs"
  > & {
    timingsMs: Pick<
      SearchExecutionDiagnostics["timingsMs"],
      "candidateCountMs" | "candidateFetchMs"
    >;
  };
}> {
  const companyFilter =
    input.companySlugs && input.companySlugs.length > 0
      ? { companySlugs: input.companySlugs }
      : undefined;
  const excludeFilter =
    input.excludeJobIds && input.excludeJobIds.length > 0
      ? { excludeJobIds: input.excludeJobIds }
      : undefined;
  const openJobOptions =
    companyFilter || excludeFilter
      ? { ...companyFilter, ...excludeFilter }
      : undefined;

  if (!input.useCandidateGeneration) {
    const fetchStartedAt = performance.now();
    const jobs = await jobRepository.findOpenWithCompany(openJobOptions);
    const candidateFetchMs = elapsedMs(fetchStartedAt);
    const openCorpusCount = jobs.length;

    return {
      jobs,
      candidateDiagnostics: {
        openCorpusCount,
        candidateCount: jobs.length,
        candidateFilterTier: "full_corpus",
        performanceRecallFallbackUsed: false,
        timingsMs: {
          candidateCountMs: 0,
          candidateFetchMs,
        },
      },
    };
  }

  const resolved = await resolveSearchCandidates({
    parsedIntent: input.parsedIntent,
    companySlugs: input.companySlugs,
    excludeJobIds: input.excludeJobIds,
  });

  return {
    jobs: resolved.jobs,
    candidateDiagnostics: resolved.diagnostics,
  };
}

async function resolveExcludeJobIds(
  options?: SearchServiceOptions,
): Promise<string[] | undefined> {
  if (options?.excludeJobIds && options.excludeJobIds.length > 0) {
    return options.excludeJobIds;
  }

  if (options?.userId) {
    const appliedJobIds = await appliedJobsService.listAppliedJobIds(options.userId);
    return appliedJobIds.length > 0 ? appliedJobIds : undefined;
  }

  return undefined;
}

async function executeSearch(
  query: string,
  options?: SearchServiceOptions,
): Promise<{
  response: SearchResponse;
  diagnostics: SearchExecutionDiagnostics | null;
}> {
  const trimmedQuery = query.trim();
  const normalizedQuery = buildQuerySearchText(trimmedQuery);
  const parsedIntent = parseQueryIntent(normalizedQuery);
  const queryIntent = buildSearchQueryIntentMeta(parsedIntent);
  const companySlugs = options?.companySlugs;
  const paginationMode = options?.pagination ?? {
    mode: "paginated" as const,
    limit: DEFAULT_SEARCH_LIMIT,
    offset: 0,
  };
  const useCandidateGeneration = paginationMode.mode !== "all";
  const excludeJobIds = await resolveExcludeJobIds(options);

  const { jobs, candidateDiagnostics } = await loadJobsForSearch({
    parsedIntent,
    companySlugs,
    excludeJobIds,
    useCandidateGeneration,
  });

  const {
    results: rankedResults,
    matchGrouping,
    productFallbackScoringPass,
    scoringMs,
    classificationMs,
  } = buildSearchResults(jobs, normalizedQuery, parsedIntent);

  const diagnostics = options?.includeDiagnostics
    ? buildSearchExecutionDiagnostics({
        candidateDiagnostics,
        productFallbackScoringPass,
        scoringMs,
        classificationMs,
      })
    : null;

  const totalMatches = rankedResults.length;
  const hasCompanyFilter = Boolean(companySlugs && companySlugs.length > 0);

  if (paginationMode.mode === "all") {
    return {
      response: {
        query: trimmedQuery,
        ...(hasCompanyFilter ? { companySlugs } : {}),
        results: rankedResults,
        meta: buildSearchResponseMeta(
          totalMatches,
          { limit: totalMatches, offset: 0 },
          totalMatches,
          companySlugs,
          queryIntent,
          matchGrouping,
        ),
      },
      diagnostics,
    };
  }

  const { limit, offset } = paginationMode;
  const pageResults = rankedResults.slice(offset, offset + limit);

  return {
    response: {
      query: trimmedQuery,
      ...(hasCompanyFilter ? { companySlugs } : {}),
      results: pageResults,
      meta: buildSearchResponseMeta(
        totalMatches,
        { limit, offset },
        pageResults.length,
        companySlugs,
        queryIntent,
        matchGrouping,
      ),
    },
    diagnostics,
  };
}

export const searchService = {
  async search(query: string, options?: SearchServiceOptions): Promise<SearchResponse> {
    const { response } = await executeSearch(query, options);
    return response;
  },

  async searchForBenchmark(
    query: string,
    options?: Omit<SearchServiceOptions, "includeDiagnostics">,
  ): Promise<SearchServiceBenchmarkResult> {
    const { response, diagnostics } = await executeSearch(query, {
      ...options,
      includeDiagnostics: true,
    });

    if (diagnostics === null) {
      throw new Error("Search benchmark diagnostics were not collected");
    }

    return { response, diagnostics };
  },
};
