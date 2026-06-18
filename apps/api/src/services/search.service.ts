import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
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
import { scoreJob } from "../search/scoreJob.js";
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

type JobWithCompany = Parameters<typeof toJobResponse>[0];

type ScoredSearchResult = JobScoreResult & {
  job: ReturnType<typeof toJobResponse>;
};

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

function toJobForScoring(job: JobWithCompany): JobForScoring {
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
  jobs: JobWithCompany[],
  normalizedQuery: string,
): ScoredSearchResult[] {
  return jobs
    .map((job) => {
      const scoring = scoreJob(normalizedQuery, toJobForScoring(job));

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
  jobs: JobWithCompany[],
  trimmedQuery: string,
  normalizedQuery: string,
  parsedIntent: QueryIntentV2,
): { results: SearchResultItem[]; matchGrouping: SearchMatchGroupingMeta } {
  const primaryScored = scoreJobsForQuery(jobs, normalizedQuery);
  const primaryResults = presentPrimaryResults(primaryScored, parsedIntent);
  const strictMatchCount = countByCategory(primaryResults, "strict");
  const relatedMatchCount = countByCategory(primaryResults, "related");

  if (strictMatchCount + relatedMatchCount > 0) {
    return {
      results: primaryResults,
      matchGrouping: buildInactiveMatchGrouping(strictMatchCount, relatedMatchCount),
    };
  }

  const fallbackPlan = buildFallbackPlan(parsedIntent);
  if (fallbackPlan === null) {
    return {
      results: primaryResults,
      matchGrouping: buildInactiveMatchGrouping(0, 0),
    };
  }

  const fallbackNormalizedQuery = buildQuerySearchText(fallbackPlan.fallbackQuery);
  const fallbackScored = scoreJobsForQuery(jobs, fallbackNormalizedQuery);
  const fallbackResults = presentFallbackResults(fallbackScored);

  return {
    results: fallbackResults,
    matchGrouping: buildActiveMatchGrouping(
      fallbackResults.length,
      fallbackPlan.matchGrouping.fallbackReason,
      fallbackPlan.matchGrouping.fallbackDetail,
    ),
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

export const searchService = {
  async search(
    query: string,
    options?: {
      companySlugs?: string[];
      pagination?: SearchPaginationMode;
    },
  ): Promise<SearchResponse> {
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
    const jobs: JobWithCompany[] = await jobRepository.findOpenWithCompany(
      companySlugs && companySlugs.length > 0 ? { companySlugs } : undefined,
    );

    const { results: rankedResults, matchGrouping } = buildSearchResults(
      jobs,
      trimmedQuery,
      normalizedQuery,
      parsedIntent,
    );

    const totalMatches = rankedResults.length;
    const hasCompanyFilter = Boolean(companySlugs && companySlugs.length > 0);

    if (paginationMode.mode === "all") {
      return {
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
      };
    }

    const { limit, offset } = paginationMode;
    const pageResults = rankedResults.slice(offset, offset + limit);

    return {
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
    };
  },
};
