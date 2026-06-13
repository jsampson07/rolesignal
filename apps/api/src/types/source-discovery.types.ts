import type { AtsProvider } from "../connectors/types.js";
import type { DiscoveredCompanySourceStatus } from "../types/discovered-company-source-status.js";

export type SourceDiscoveryCandidateOutcome = "created" | "updated" | "skipped";

export type SourceDiscoverySkipReason =
  | "rejected"
  | "converted"
  | "failed"
  | "already_registered";

export type SourceDiscoveryCandidateResult = {
  id: string;
  provider: AtsProvider;
  externalId: string;
  sourceUrl: string;
  status: DiscoveredCompanySourceStatus;
  confidence: number;
  outcome: SourceDiscoveryCandidateOutcome;
};

export type SourceDiscoverySkippedCandidate = {
  provider: AtsProvider;
  externalId: string;
  reason: SourceDiscoverySkipReason;
};

export type RunSourceDiscoveryResult = {
  companyId: string;
  careersUrl: string;
  scannedAt: string;
  candidates: SourceDiscoveryCandidateResult[];
  skipped: SourceDiscoverySkippedCandidate[];
};
