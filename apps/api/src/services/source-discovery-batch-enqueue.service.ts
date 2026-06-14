import {
  RUN_SOURCE_DISCOVERY_BATCH_JOB_NAME,
  SOURCE_DISCOVERY_QUEUE_NAME,
  createSourceDiscoveryQueue,
} from "@rolesignal/ingestion-queue";

import { SourceDiscoveryBatchEnqueueUnavailableError } from "./source-discovery-batch.errors.js";

export type EnqueueSourceDiscoveryBatchOptions = {
  triggeredBy?: string;
};

export type EnqueueSourceDiscoveryBatchResult = {
  status: "queued";
  queueName: string;
  jobName: string;
  jobId: string;
  runId: string;
  triggeredBy: string;
};

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

type SourceDiscoveryQueue = ReturnType<typeof createSourceDiscoveryQueue>;

let queue: SourceDiscoveryQueue | undefined;

function getSourceDiscoveryQueue(): SourceDiscoveryQueue {
  queue ??= createSourceDiscoveryQueue(redisUrl);
  return queue;
}

function resolveTriggeredBy(options?: EnqueueSourceDiscoveryBatchOptions): string {
  const value = options?.triggeredBy?.trim();
  if (value && value.length > 0) {
    return value;
  }
  return "admin-batch";
}

export const sourceDiscoveryBatchEnqueueService = {
  async enqueueBatchRun(
    runId: string,
    options?: EnqueueSourceDiscoveryBatchOptions,
  ): Promise<EnqueueSourceDiscoveryBatchResult> {
    const triggeredBy = resolveTriggeredBy(options);

    try {
      const job = await getSourceDiscoveryQueue().add(RUN_SOURCE_DISCOVERY_BATCH_JOB_NAME, {
        runId,
        triggeredBy,
      });

      if (job.id === undefined) {
        throw new SourceDiscoveryBatchEnqueueUnavailableError(
          "Source discovery queue did not return a job id",
        );
      }

      return {
        status: "queued",
        queueName: SOURCE_DISCOVERY_QUEUE_NAME,
        jobName: RUN_SOURCE_DISCOVERY_BATCH_JOB_NAME,
        jobId: job.id,
        runId,
        triggeredBy,
      };
    } catch (error) {
      if (error instanceof SourceDiscoveryBatchEnqueueUnavailableError) {
        throw error;
      }

      throw new SourceDiscoveryBatchEnqueueUnavailableError(
        "Source discovery queue is unavailable",
        { cause: error },
      );
    }
  },
};
