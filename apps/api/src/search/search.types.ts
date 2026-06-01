import type { JobResponse } from "../types/job.types.js";

export type QueryIntent = {
  wantsSoftwareEngineering: boolean;
  wantsEntryLevel: boolean;
  explicitlyWantsSeniorPlus: boolean;
  explicitlyWantsSales: boolean;
  wantsSeniorIc: boolean;
  wantsManagement: boolean;
  isBroadCategoryQuery: boolean;
};

export type JobForScoring = {
  title: string;
  description: string | null;
  roleFamily: string | null;
  seniority: string | null;
  location: string | null;
};

export type JobScoreResult = {
  score: number;
  matchedSignals: string[];
  penalties: string[];
};

export type SearchResultItem = {
  job: JobResponse;
  score: number;
  matchedSignals: string[];
  penalties: string[];
};

export type SearchResponseMeta = {
  resultCount: number;
  searchedCompanySlugs?: string[];
  searchedCompanyCount?: number;
};

export type SearchResponse = {
  query: string;
  companySlugs?: string[];
  results: SearchResultItem[];
  meta: SearchResponseMeta;
};
