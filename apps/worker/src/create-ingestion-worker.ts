import { Worker } from "bullmq";

import {
  INGESTION_QUEUE_NAME,
  INGEST_COMPANY_SOURCE_JOB_NAME,
  createRedisConnectionOptions,
  type IngestCompanySourceJobData,
} from "@rolesignal/ingestion-queue";

import { processIngestCompanySourceJob } from "./processors/ingest-company-source.processor.js";

export function createIngestionWorker(redisUrl: string): Worker {
  return new Worker<IngestCompanySourceJobData>(
    INGESTION_QUEUE_NAME,
    async (job) => {
      if (job.name !== INGEST_COMPANY_SOURCE_JOB_NAME) {
        throw new Error(`Unexpected job name: ${job.name}`);
      }

      await processIngestCompanySourceJob(job.data);
    },
    {
      connection: createRedisConnectionOptions(redisUrl),
      concurrency: 1,
    },
  );
}
