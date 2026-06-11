import type { SearchResponse } from "../search/search.types.js";

export type SavedSearchResponse = {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type SavedSearchRunCriteria = {
  query: string;
  companySlugs: string[];
};

export type SavedSearchCheckStatusResponse =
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

export type SavedSearchListItemResponse = SavedSearchResponse & {
  checkStatus: SavedSearchCheckStatusResponse;
};

export type AcknowledgeSavedSearchAlertsResponse = {
  checkStatus: SavedSearchCheckStatusResponse;
};

export type ViewSavedSearchNewMatchesResponse = {
  checkStatus: SavedSearchCheckStatusResponse;
};

export type CreateSavedSearchInput = {
  name?: string | null;
  query: string;
  companySlugs?: string[];
};

export type UpdateSavedSearchInput = {
  name?: string | null;
  query?: string;
  companySlugs?: string[];
};

export type RunSavedSearchResponse = {
  savedSearch: SavedSearchResponse;
  search: SearchResponse;
};

export type SavedSearchRunResponse = {
  id: string;
  savedSearchId: string;
  query: string;
  companySlugs: string[];
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  matchCount: number;
  newMatchCount: number;
};

export type SavedSearchMatchResponse = {
  jobId: string;
  rank: number;
  score: number;
  isNewMatch: boolean;
  matchedSignals: string[];
  penalties: string[];
};

export type CreateSavedSearchRunResponse = {
  savedSearch: SavedSearchResponse;
  run: SavedSearchRunResponse;
  search: SearchResponse;
  matches: SavedSearchMatchResponse[];
  newMatchJobIds: string[];
};

export type ListSavedSearchRunsResponse = {
  savedSearch: SavedSearchResponse;
  runs: SavedSearchRunResponse[];
};

export type GetSavedSearchRunResponse = {
  savedSearch: SavedSearchResponse;
  run: SavedSearchRunResponse;
  matches: SavedSearchMatchResponse[];
};
