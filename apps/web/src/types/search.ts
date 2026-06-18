export type CompanySummary = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
};

export type JobResponse = {
  id: string;
  companyId: string;
  title: string;
  description: string | null;
  location: string | null;
  jobUrl: string | null;
  roleFamily: string | null;
  seniority: string | null;
  employmentType: string | null;
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: string | null;
  skills: string[];
  status: string;
  firstSeenAt: string;
  lastSeenAt: string;
  closedAt: string | null;
  reopenedAt: string | null;
  missingRunCount: number;
  externalJobId: string | null;
  companySourceId: string | null;
  createdAt: string;
  updatedAt: string;
  company: CompanySummary;
};

export type MatchTier = "strong" | "good" | "possible" | "weak";

export type MatchCategory = "strict" | "related" | "broader_fallback";

export type SearchResultItem = {
  job: JobResponse;
  score: number;
  matchedSignals: string[];
  penalties: string[];
  matchTier?: MatchTier;
  matchCategory?: MatchCategory;
  isFallbackMatch?: boolean;
};

export type SearchMatchGroupingMeta = {
  strictMatchCount: number;
  relatedMatchCount: number;
  fallbackMatchCount: number;
  fallbackActivated: boolean;
  fallbackReason: string | null;
  fallbackDetail: string | null;
};

export type SearchQueryIntentChip = {
  value: string;
  label: string;
};

export type SearchQueryIntentMeta = {
  roleFamily: SearchQueryIntentChip | null;
  specialization: SearchQueryIntentChip | null;
  seniority: SearchQueryIntentChip[];
  requestedSkills: SearchQueryIntentChip[];
  titlePhrase: string | null;
  hasTitleSpecialization: boolean;
};

export type SearchResponseMeta = {
  /** Total filtered matches across all pages. */
  resultCount: number;
  totalMatches: number;
  returnedCount: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  searchedCompanySlugs?: string[];
  searchedCompanyCount?: number;
  queryIntent?: SearchQueryIntentMeta;
  matchGrouping?: SearchMatchGroupingMeta;
};

export type SearchResponse = {
  query: string;
  companySlugs?: string[];
  results: SearchResultItem[];
  meta: SearchResponseMeta;
};

export type SearchErrorResponse = {
  error: string;
};

export type CompanyResponse = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  careersUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CompaniesResponse = {
  companies: CompanyResponse[];
};

export type CreateCompanyRequest = {
  name: string;
  slug?: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};

export type CreateCompanyResponse = {
  company: CompanyResponse;
};

export type UpdateCompanyRequest = {
  name?: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};

export type UpdateCompanyResponse = {
  company: CompanyResponse;
};

export type ApiErrorResponse = {
  error: string;
};
