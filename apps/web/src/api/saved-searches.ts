import type {
  AcknowledgeSavedSearchAlertsResponse,
  ViewSavedSearchNewMatchesResponse,
  CreateSavedSearchRequest,
  CreateSavedSearchResponse,
  CreateSavedSearchRunResponse,
  GetSavedSearchRunResponse,
  SavedSearchErrorResponse,
  SavedSearchesResponse,
  UpdateSavedSearchRequest,
  UpdateSavedSearchResponse,
} from "../types/saved-search.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

const credentials: RequestCredentials = "include";

export class SavedSearchesRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SavedSearchesRequestError";
  }
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as SavedSearchErrorResponse;
    if (body.error) {
      return body.error;
    }
  } catch {
    // Keep the default status message when the body is not JSON.
  }

  return fallback;
}

async function parseJsonResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new SavedSearchesRequestError(fallbackMessage);
  }
}

export async function fetchSavedSearches(): Promise<SavedSearchesResponse> {
  const url = `${apiBaseUrl}/saved-searches`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load saved searches (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<SavedSearchesResponse>(
    response,
    "Unexpected response while loading saved searches.",
  );
}

export async function createSavedSearch(
  body: CreateSavedSearchRequest,
): Promise<CreateSavedSearchResponse> {
  const trimmedQuery = body.query.trim();

  if (trimmedQuery.length === 0) {
    throw new SavedSearchesRequestError("Saved search query is required.");
  }

  const payload: CreateSavedSearchRequest = {
    query: trimmedQuery,
    companySlugs: body.companySlugs ?? [],
  };

  if (body.name !== undefined) {
    const trimmedName = body.name?.trim() ?? "";
    payload.name = trimmedName.length > 0 ? trimmedName : null;
  }

  const url = `${apiBaseUrl}/saved-searches`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(payload),
    });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to save search (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<CreateSavedSearchResponse>(
    response,
    "Unexpected response while saving the search.",
  );
}

export async function getSavedSearchRun(
  savedSearchId: string,
  runId: string,
): Promise<GetSavedSearchRunResponse> {
  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(savedSearchId)}/runs/${encodeURIComponent(runId)}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load saved search run (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<GetSavedSearchRunResponse>(
    response,
    "Unexpected response while loading saved search run.",
  );
}

export async function viewSavedSearchNewMatches(
  savedSearchId: string,
): Promise<ViewSavedSearchNewMatchesResponse> {
  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(savedSearchId)}/view-new-matches`;
  let response: Response;

  try {
    response = await fetch(url, { method: "POST", credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to mark saved search new matches as viewed (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<ViewSavedSearchNewMatchesResponse>(
    response,
    "Unexpected response while marking saved search new matches as viewed.",
  );
}

export async function acknowledgeSavedSearchAlerts(
  savedSearchId: string,
): Promise<AcknowledgeSavedSearchAlertsResponse> {
  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(savedSearchId)}/acknowledge-alerts`;
  let response: Response;

  try {
    response = await fetch(url, { method: "POST", credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to acknowledge saved search alerts (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<AcknowledgeSavedSearchAlertsResponse>(
    response,
    "Unexpected response while acknowledging saved search alerts.",
  );
}

export async function createSavedSearchRun(
  savedSearchId: string,
): Promise<CreateSavedSearchRunResponse> {
  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(savedSearchId)}/runs`;
  let response: Response;

  try {
    response = await fetch(url, { method: "POST", credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to check saved search for new matches (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<CreateSavedSearchRunResponse>(
    response,
    "Unexpected response while checking saved search for new matches.",
  );
}

export async function updateSavedSearch(
  id: string,
  body: UpdateSavedSearchRequest,
): Promise<UpdateSavedSearchResponse> {
  const payload: UpdateSavedSearchRequest = {};

  if ("name" in body) {
    const trimmedName = body.name?.trim() ?? "";
    payload.name = trimmedName.length > 0 ? trimmedName : null;
  }

  if (body.query !== undefined) {
    const trimmedQuery = body.query.trim();
    if (trimmedQuery.length === 0) {
      throw new SavedSearchesRequestError("Saved search query is required.");
    }
    payload.query = trimmedQuery;
  }

  if (body.companySlugs !== undefined) {
    payload.companySlugs = body.companySlugs;
  }

  if (Object.keys(payload).length === 0) {
    throw new SavedSearchesRequestError(
      "At least one of name, query, or company filters must be provided.",
    );
  }

  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(id)}`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(payload),
    });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to update saved search (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }

  return parseJsonResponse<UpdateSavedSearchResponse>(
    response,
    "Unexpected response while updating the saved search.",
  );
}

export async function deleteSavedSearch(id: string): Promise<void> {
  const url = `${apiBaseUrl}/saved-searches/${encodeURIComponent(id)}`;
  let response: Response;

  try {
    response = await fetch(url, { method: "DELETE", credentials });
  } catch {
    throw new SavedSearchesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to delete saved search (${response.status}).`,
    );
    throw new SavedSearchesRequestError(message);
  }
}
