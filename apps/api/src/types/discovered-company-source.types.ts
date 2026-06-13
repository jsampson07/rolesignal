import type { DiscoveredCompanySourceStatus } from "./discovered-company-source-status.js";

export type CreateDiscoveredCompanySourceInput = {
  companyId?: string | null;
  companyName?: string | null;
  websiteUrl?: string | null;
  careersUrl?: string | null;
  provider: string;
  externalId: string;
  sourceUrl: string;
  confidence: number;
  evidence?: unknown;
  status?: DiscoveredCompanySourceStatus;
};

export type UpdateDiscoveredCompanySourceInput = {
  status?: DiscoveredCompanySourceStatus;
  errorMessage?: string | null;
  convertedCompanySourceId?: string | null;
  confidence?: number;
  evidence?: unknown;
  sourceUrl?: string;
  careersUrl?: string | null;
};
