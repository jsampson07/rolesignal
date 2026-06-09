import type { SearchResponse } from "./search.js";

export type SavedSearch = {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  createdAt: string;
  updatedAt: string;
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
  savedSearch: SavedSearch;
};

export type UpdateSavedSearchRequest = {
  name?: string | null;
  query?: string;
  companySlugs?: string[];
};

export type UpdateSavedSearchResponse = {
  savedSearch: SavedSearch;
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
  savedSearch: SavedSearch;
  runs: SavedSearchRunSummary[];
};

export type CreateSavedSearchRunResponse = {
  savedSearch: SavedSearch;
  run: SavedSearchRunSummary;
  search: SearchResponse;
  matches: SavedSearchMatchSummary[];
  newMatchJobIds: string[];
};

export type SavedSearchCheckSummary = {
  lastCheckedAt: string;
  newMatchCount: number;
  matchCount: number;
};

export type SavedSearchRunCriteria = {
  query: string;
  companySlugs: string[];
};

export type SavedSearchCheckStatusState =
  | { kind: "never_checked" }
  | { kind: "summary"; summary: SavedSearchCheckSummary; latestRunCriteria: SavedSearchRunCriteria }
  | { kind: "unavailable" };
