import { Queue, type ConnectionOptions } from "bullmq";

export const INGESTION_QUEUE_NAME = "ingestion";

export const INGEST_COMPANY_SOURCE_JOB_NAME = "ingest-company-source";

export type IngestCompanySourceJobData = {
  companySourceId: string;
  triggeredBy?: string;
};

export function createRedisConnectionOptions(
  redisUrl: string,
): ConnectionOptions {
  return { url: redisUrl };
}

export function createIngestionQueue(
  redisUrl: string,
): Queue<IngestCompanySourceJobData> {
  return new Queue<IngestCompanySourceJobData>(INGESTION_QUEUE_NAME, {
    connection: createRedisConnectionOptions(redisUrl),
  });
}
