import type { DiscoveredCompanySourceResponse } from "./discovered-company-source-response.types.js";
import type { RegisterCompanySourceResult } from "../services/company-source-registration.service.js";

export const BULK_CONVERT_MAX_DISCOVERIES = 100;

export const ACTIONABLE_DISCOVERIES_DEFAULT_LIMIT = 500;

export type BulkConvertDiscoveryRowStatus = "succeeded" | "failed";

export type BulkConvertDiscoveryRowResult =
  | {
      discoveryId: string;
      status: "succeeded";
      outcome: "created" | "reused";
      discovery: DiscoveredCompanySourceResponse;
      companySource: RegisterCompanySourceResult;
    }
  | {
      discoveryId: string;
      status: "failed";
      code: string;
      error: string;
      discovery?: DiscoveredCompanySourceResponse;
    };

export type BulkConvertDiscoveriesSummary = {
  total: number;
  succeeded: number;
  failed: number;
  created: number;
  reused: number;
};

export type BulkConvertDiscoveriesResponse = {
  summary: BulkConvertDiscoveriesSummary;
  results: BulkConvertDiscoveryRowResult[];
};

export type ListActionableDiscoveredCompanySourcesResult = {
  discoveries: DiscoveredCompanySourceResponse[];
};
