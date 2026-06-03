import {
  INGEST_COMPANY_SOURCE_JOB_NAME,
  INGESTION_QUEUE_NAME,
  createIngestionQueue,
} from "@rolesignal/ingestion-queue";

import { companySourceRepository } from "../repositories/company-source.repository.js";
import { IngestionServiceError } from "./ingestion.errors.js";

export type EnqueueIngestionOptions = {
  triggeredBy?: string;
};

export type EnqueueIngestionResult = {
  status: "queued";
  queueName: string;
  jobName: string;
  jobId: string;
  companySourceId: string;
  triggeredBy: string;
};

export class IngestionEnqueueUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "IngestionEnqueueUnavailableError";
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

type IngestionQueue = ReturnType<typeof createIngestionQueue>;

let queue: IngestionQueue | undefined;

function getIngestionQueue(): IngestionQueue {
  queue ??= createIngestionQueue(redisUrl);
  return queue;
}

function resolveTriggeredBy(options?: EnqueueIngestionOptions): string {
  const value = options?.triggeredBy?.trim();
  if (value && value.length > 0) {
    return value;
  }
  return "api-enqueue";
}

export const ingestionEnqueueService = {
  async enqueueCompanySourceIngestion(
    companySourceId: string,
    options?: EnqueueIngestionOptions,
  ): Promise<EnqueueIngestionResult> {
    const source = await companySourceRepository.getCompanySourceById(companySourceId);
    if (source === null) {
      throw new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      );
    }

    if (!source.enabled) {
      throw new IngestionServiceError(
        "COMPANY_SOURCE_DISABLED",
        `Company source "${companySourceId}" is disabled`,
      );
    }

    const triggeredBy = resolveTriggeredBy(options);

    try {
      const job = await getIngestionQueue().add(INGEST_COMPANY_SOURCE_JOB_NAME, {
        companySourceId,
        triggeredBy,
      });

      if (job.id === undefined) {
        throw new IngestionEnqueueUnavailableError(
          "Ingestion queue did not return a job id",
        );
      }

      return {
        status: "queued",
        queueName: INGESTION_QUEUE_NAME,
        jobName: INGEST_COMPANY_SOURCE_JOB_NAME,
        jobId: job.id,
        companySourceId,
        triggeredBy,
      };
    } catch (error) {
      if (
        error instanceof IngestionServiceError ||
        error instanceof IngestionEnqueueUnavailableError
      ) {
        throw error;
      }

      throw new IngestionEnqueueUnavailableError(
        "Ingestion queue is unavailable",
        { cause: error },
      );
    }
  },
};
