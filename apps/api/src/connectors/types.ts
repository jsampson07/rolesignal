/** Which ATS implementation to use. */
export type AtsProvider = "greenhouse" | "lever" | "ashby";

/** Resolved config for one company source (from DB, validated). */
export type CompanySourceConfig = {
  companySourceId: string;
  companyId: string;
  provider: AtsProvider;
  /** Provider-specific identifier, e.g. Greenhouse board_token. */
  externalId: string;
  enabled: boolean;
};

/** Provider-agnostic job shape produced by connectors. */
export type NormalizedExternalJob = {
  /** Stable id from ATS (Greenhouse: numeric job id as string). */
  externalJobId: string;
  title: string;
  /** Plain text or HTML; ingestion may strip HTML later. */
  description: string | null;
  location: string | null;
  /** Canonical apply/career URL from ATS. */
  jobUrl: string;
  provider: AtsProvider;
  /** ISO timestamp from ATS if available. */
  providerUpdatedAt: string | null;
  employmentType: string | null;
};

/** Result of a single fetch; no DB access. */
export type ConnectorFetchResult = {
  provider: AtsProvider;
  externalId: string;
  fetchedAt: Date;
  jobs: NormalizedExternalJob[];
  /** Opaque provider payloads keyed by provider job id (for raw_job_posts). */
  rawByExternalJobId: Record<string, unknown>;
};

export interface AtsConnector {
  readonly provider: AtsProvider;
  validateConfig(config: unknown): CompanySourceConfig;
  fetchJobs(source: CompanySourceConfig): Promise<ConnectorFetchResult>;
}
