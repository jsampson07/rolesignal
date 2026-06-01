import type { SearchErrorResponse, SearchResponse } from "../types/search.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export class SearchRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SearchRequestError";
  }
}

export async function searchJobs(
  query: string,
  companySlugs: string[] = [],
): Promise<SearchResponse> {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length === 0) {
    throw new SearchRequestError(
      'Search for a role first, like "software engineer" or "sales engineer."',
    );
  }

  const params = new URLSearchParams({ query: trimmedQuery });

  if (companySlugs.length > 0) {
    params.set("companySlugs", companySlugs.join(","));
  }

  const url = `${apiBaseUrl}/search?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url);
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
