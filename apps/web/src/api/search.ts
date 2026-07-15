import type { SearchErrorResponse, SearchResponse } from "../types/search.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export type SearchJobsOptions = {
  limit?: number;
  offset?: number;
};

export class SearchRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SearchRequestError";
  }
}

export function buildSearchQueryParams(
  query: string,
  companySlugs: string[] = [],
  options: SearchJobsOptions = {},
): URLSearchParams {
  const trimmedQuery = query.trim();
  const params = new URLSearchParams({ query: trimmedQuery });

  if (companySlugs.length > 0) {
    params.set("companySlugs", companySlugs.join(","));
  }

  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }

  if (options.offset !== undefined) {
    params.set("offset", String(options.offset));
  }

  return params;
}

export function appendSearchPage(
  current: SearchResponse,
  nextPage: SearchResponse,
): SearchResponse {
  const existingIds = new Set(current.results.map((result) => result.job.id));
  const appendedResults = nextPage.results.filter((result) => !existingIds.has(result.job.id));
  const mergedResults = [...current.results, ...appendedResults];

  return {
    ...nextPage,
    results: mergedResults,
    meta: {
      ...nextPage.meta,
      returnedCount: mergedResults.length,
      hasMore: mergedResults.length < nextPage.meta.totalMatches,
    },
  };
}

export async function searchJobs(
  query: string,
  companySlugs: string[] = [],
  options: SearchJobsOptions = {},
): Promise<SearchResponse> {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length === 0) {
    throw new SearchRequestError(
      'Search for a role first, like "software engineer" or "sales engineer."',
    );
  }

  const params = buildSearchQueryParams(trimmedQuery, companySlugs, options);
  const url = `${apiBaseUrl}/search?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials: "include" });
  } catch {
    throw new SearchRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    let message = `Search failed (${response.status}).`;

    try {
      const body = (await response.json()) as SearchErrorResponse;
      if (body.error) {
        message = body.error;
      }
    } catch {
      // Keep the default status message when the body is not JSON.
    }

    throw new SearchRequestError(message);
  }

  return (await response.json()) as SearchResponse;
}
