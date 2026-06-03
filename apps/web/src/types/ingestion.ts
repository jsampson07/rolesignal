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
