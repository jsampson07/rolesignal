import type { CompanyResponse } from "./search.js";

export type BulkImportCompanyRow = {
  name: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};

export type BulkImportRowResult =
  | {
      rowIndex: number;
      status: "created" | "reused";
      company: CompanyResponse;
      message?: string;
    }
  | {
      rowIndex: number;
      status: "failed";
      error: string;
      input: BulkImportCompanyRow;
    };

export type BulkImportCompaniesSummary = {
  total: number;
  created: number;
  reused: number;
  failed: number;
};

export type BulkImportCompaniesResponse = {
  summary: BulkImportCompaniesSummary;
  results: BulkImportRowResult[];
};

export type BulkImportCompaniesRequest = {
  rows: BulkImportCompanyRow[];
};
