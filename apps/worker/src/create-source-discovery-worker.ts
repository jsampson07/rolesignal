import { Worker } from "bullmq";

import {
  RUN_SOURCE_DISCOVERY_BATCH_JOB_NAME,
  SOURCE_DISCOVERY_QUEUE_NAME,
  createRedisConnectionOptions,
  type RunSourceDiscoveryBatchJobData,
} from "@rolesignal/ingestion-queue";

import { processRunSourceDiscoveryBatchJob } from "./processors/run-source-discovery-batch.processor.js";

export function createSourceDiscoveryWorker(redisUrl: string): Worker {
  return new Worker<RunSourceDiscoveryBatchJobData>(
    SOURCE_DISCOVERY_QUEUE_NAME,
    async (job) => {
      if (job.name !== RUN_SOURCE_DISCOVERY_BATCH_JOB_NAME) {
        throw new Error(`Unexpected job name: ${job.name}`);
      }

      await processRunSourceDiscoveryBatchJob(job.data);
    },
    {
      connection: createRedisConnectionOptions(redisUrl),
      concurrency: 1,
    },
  );
}
