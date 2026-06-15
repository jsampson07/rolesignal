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

export type BulkConvertDiscoveryRowStatus = "succeeded" | "failed";

export type BulkConvertDiscoveryRowResult =
  | {
      discoveryId: string;
      status: "succeeded";
      outcome: "created" | "reused";
      discovery: DiscoveredCompanySourceResponse;
      companySource: ConvertCompanySourceResult;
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

export type BulkConvertSourceDiscoveriesResponse = {
  summary: BulkConvertDiscoveriesSummary;
  results: BulkConvertDiscoveryRowResult[];
};

export type ListActionableSourceDiscoveriesResponse = {
  discoveries: DiscoveredCompanySourceResponse[];
};

export type RecentBulkConvertedSource = {
  discoveryId: string;
  companyId: string;
  companyName: string;
  provider: AtsProvider;
  externalId: string;
  sourceUrl: string;
  outcome: "created" | "reused";
  companySourceId: string;
};

export type RecentBulkConvertFailure = {
  discoveryId: string;
  companyName: string | null;
  provider: AtsProvider | null;
  externalId: string | null;
  sourceUrl: string | null;
  error: string;
};

export type RecentBulkConvertFeedback = {
  succeeded: RecentBulkConvertedSource[];
  failed: RecentBulkConvertFailure[];
};
