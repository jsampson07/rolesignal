import type { AtsProvider } from "../connectors/types.js";
import type { DiscoveredCompanySourceStatus } from "./discovered-company-source-status.js";
import type { RegisterCompanySourceResult } from "../services/company-source-registration.service.js";

export type DiscoveredCompanySourceResponse = {
  id: string;
  companyId: string | null;
  companyName: string | null;
  websiteUrl: string | null;
  careersUrl: string | null;
  provider: AtsProvider;
  externalId: string;
  sourceUrl: string;
  status: DiscoveredCompanySourceStatus;
  confidence: number;
  evidence: unknown;
  errorMessage: string | null;
  convertedCompanySourceId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ListDiscoveredCompanySourcesResult = {
  discoveries: DiscoveredCompanySourceResponse[];
};

export type RejectDiscoveredCompanySourceResult = {
  discovery: DiscoveredCompanySourceResponse;
};

export type ConvertDiscoveredCompanySourceResult = {
  discovery: DiscoveredCompanySourceResponse;
  companySource: RegisterCompanySourceResult;
};
