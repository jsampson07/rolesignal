import type { SourceHealthStatus } from "./source-health.types.js";

export type CompanySourceResponse = {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  healthStatus: SourceHealthStatus;
  healthLabel: string;
  lastRunAt: Date | null;
  lastRunStatus: string | null;
  lastFailureAt: Date | null;
  lastFailureMessage: string | null;
  isStale: boolean;
  staleAfter: Date | null;
};
