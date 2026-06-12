import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
import { buildSearchQueryIntentMeta } from "../search/buildSearchQueryIntentMeta.js";
import { DEFAULT_SEARCH_LIMIT } from "../search/parseSearchPagination.js";
import { buildQuerySearchText } from "../search/normalize.js";
import { parseQueryIntent } from "../search/parseQueryIntent.js";
import { filterRelevantResults } from "../search/relevance.js";
import { scoreJob } from "../search/scoreJob.js";
import type {
  SearchPaginationMode,
  SearchQueryIntentMeta,
  SearchResponse,
  SearchResponseMeta,
  SearchResultItem,
} from "../search/search.types.js";

type JobWithCompany = Parameters<typeof toJobResponse>[0];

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
    const queryIntent = buildSearchQueryIntentMeta(parseQueryIntent(normalizedQuery));
    const companySlugs = options?.companySlugs;
    const paginationMode = options?.pagination ?? {
      mode: "paginated" as const,
      limit: DEFAULT_SEARCH_LIMIT,
      offset: 0,
    };
    const jobs: JobWithCompany[] = await jobRepository.findOpenWithCompany(
      companySlugs && companySlugs.length > 0 ? { companySlugs } : undefined,
    );

    const rankedResults: SearchResultItem[] = filterRelevantResults(
      jobs
        .map((job) => {
          const scoring = scoreJob(normalizedQuery, {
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
          });

          return {
            job: toJobResponse(job),
            score: scoring.score,
            matchedSignals: scoring.matchedSignals,
            penalties: scoring.penalties,
          };
        })
        .sort((left, right) => {
          if (right.score !== left.score) {
            return right.score - left.score;
          }

          const fullTitleRankDiff =
            fullTitleMatchRank(right.matchedSignals) -
            fullTitleMatchRank(left.matchedSignals);
          if (fullTitleRankDiff !== 0) {
            return fullTitleRankDiff;
          }

          return left.job.title.localeCompare(right.job.title);
        }),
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
      ),
    };
  },
};
