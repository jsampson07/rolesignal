import type { SearchResponse } from "./search.js";

export type SavedSearch = {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  createdAt: string;
  updatedAt: string;
  checkStatus: SavedSearchCheckStatus;
};

export type SavedSearchRunCriteria = {
  query: string;
  companySlugs: string[];
};

export type SavedSearchCheckStatus =
  | {
      kind: "never_checked";
      unseenNewMatchCount: 0;
      latestRunId: null;
    }
  | {
      kind: "summary";
      lastCheckedAt: string;
      matchCount: number;
      latestRunCriteria: SavedSearchRunCriteria;
      latestRunId: string;
      criteriaStale: boolean;
      unseenNewMatchCount: number;
      latestRunNewMatchCount: number;
      cardNewMatchCount: number;
    };

export type SavedSearchesResponse = {
  savedSearches: SavedSearch[];
};

export type CreateSavedSearchRequest = {
  query: string;
  companySlugs?: string[];
  name?: string | null;
};

export type CreateSavedSearchResponse = {
  savedSearch: Omit<SavedSearch, "checkStatus">;
};

export type UpdateSavedSearchRequest = {
  name?: string | null;
  query?: string;
  companySlugs?: string[];
};

export type UpdateSavedSearchResponse = {
  savedSearch: Omit<SavedSearch, "checkStatus">;
};

export type SavedSearchErrorResponse = {
  error: string;
};

export type SavedSearchRunSummary = {
  id: string;
  savedSearchId: string;
  query: string;
  companySlugs: string[];
  status: string;
  startedAt: string;
  finishedAt: string | null;
  matchCount: number;
  newMatchCount: number;
};

export type SavedSearchMatchSummary = {
  jobId: string;
  rank: number;
  score: number;
  isNewMatch: boolean;
  matchedSignals: string[];
  penalties: string[];
};

export type ListSavedSearchRunsResponse = {
  savedSearch: Omit<SavedSearch, "checkStatus">;
  runs: SavedSearchRunSummary[];
};

export type GetSavedSearchRunResponse = {
  savedSearch: Omit<SavedSearch, "checkStatus">;
  run: SavedSearchRunSummary;
  matches: SavedSearchMatchSummary[];
};

export type CreateSavedSearchRunResponse = {
  savedSearch: Omit<SavedSearch, "checkStatus">;
  run: SavedSearchRunSummary;
  search: SearchResponse;
  matches: SavedSearchMatchSummary[];
  newMatchJobIds: string[];
};

export type AcknowledgeSavedSearchAlertsResponse = {
  checkStatus: SavedSearchCheckStatus;
};

export type ViewSavedSearchNewMatchesResponse = {
  checkStatus: SavedSearchCheckStatus;
};

export type SavedSearchCheckSummary = {
  lastCheckedAt: string;
  matchCount: number;
};

/** @deprecated Use SavedSearchCheckStatus from list items instead. */
export type SavedSearchCheckStatusState = SavedSearchCheckStatus | { kind: "unavailable" };

export type SavedSearchCheckSummaryLegacy = {
  lastCheckedAt: string;
  newMatchCount: number;
  matchCount: number;
};
