export type SourceHealthStatus =
  | "disabled"
  | "never_run"
  | "running"
  | "failing"
  | "stale"
  | "healthy";

export type CompanySourceResponse = {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: string | null;
  createdAt: string;
  updatedAt: string;
  healthStatus: SourceHealthStatus;
  healthLabel: string;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastFailureAt: string | null;
  lastFailureMessage: string | null;
  isStale: boolean;
  staleAfter: string | null;
};

export type CompanySourcesResponse = {
  sources: CompanySourceResponse[];
};

export type UpdateCompanySourceRequest = {
  enabled?: boolean;
  displayName?: string | null;
};

export type RegisterCompanySourceRequest = {
  input: string;
  provider?: "greenhouse" | "lever" | "ashby";
};

export type RegisterCompanySourceOutcome = "created" | "reused";

export type RegisterCompanySourceResponse = {
  id: string;
  companyId: string;
  provider: "greenhouse" | "lever" | "ashby";
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  outcome: RegisterCompanySourceOutcome;
};

export type ApiErrorResponse = {
  error: string;
};
