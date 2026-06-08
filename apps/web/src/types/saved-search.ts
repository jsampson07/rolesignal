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

export type SavedSearchErrorResponse = {
  error: string;
};
