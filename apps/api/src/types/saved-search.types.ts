import type { SearchResponse } from "../search/search.types.js";

export type SavedSearchResponse = {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  createdAt: Date;
  updatedAt: Date;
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
