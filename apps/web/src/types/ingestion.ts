export type IngestionRunListItem = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
};

export type IngestionRunsResponse = {
  companySourceId: string;
  runs: IngestionRunListItem[];
};

export type EnqueueIngestionResponse = {
  status: "queued";
  queueName: string;
  jobName: string;
  jobId: string;
  companySourceId: string;
  triggeredBy: string;
};

export type IngestionConnectorError = {
  id: string;
  code: string;
  message: string;
  retryable: boolean;
  rawContext: unknown;
  createdAt: string;
};

export type IngestionRunCompanySource = {
  id: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  company: {
    id: string;
    name: string;
    slug: string;
  };
};

export type IngestionRunDetail = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  companySource: IngestionRunCompanySource;
  connectorErrors: IngestionConnectorError[];
};
