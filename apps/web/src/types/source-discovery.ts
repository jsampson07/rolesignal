export type AtsProvider = "greenhouse" | "lever" | "ashby";

export type DiscoveredCompanySourceStatus =
  | "pending"
  | "rejected"
  | "converted"
  | "failed";

export type SourceDiscoveryCandidateOutcome = "created" | "updated" | "skipped";

export type SourceDiscoverySkipReason =
  | "rejected"
  | "converted"
  | "failed"
  | "already_registered";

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
  createdAt: string;
  updatedAt: string;
};

export type ListSourceDiscoveriesResponse = {
  discoveries: DiscoveredCompanySourceResponse[];
};

export type RejectSourceDiscoveryResponse = {
  discovery: DiscoveredCompanySourceResponse;
};

export type ConvertCompanySourceResult = {
  id: string;
  companyId: string;
  provider: AtsProvider;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  outcome: "created" | "reused";
};

export type ConvertSourceDiscoveryResponse = {
  discovery: DiscoveredCompanySourceResponse;
  companySource: ConvertCompanySourceResult;
};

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

export type RunSourceDiscoveryResponse = {
  companyId: string;
  careersUrl: string;
  scannedAt: string;
  candidates: SourceDiscoveryCandidateResult[];
  skipped: SourceDiscoverySkippedCandidate[];
};
