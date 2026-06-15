import { companySourceRepository } from "../repositories/company-source.repository.js";
import type {
  BatchEnqueueIngestionResult,
  BatchIngestionFailedRowResult,
  BatchIngestionRowResult,
} from "../types/ingestion-batch.types.js";
import { BATCH_INGESTION_MAX_SOURCES } from "../types/ingestion-batch.types.js";
import { IngestionServiceError } from "./ingestion.errors.js";
import {
  IngestionEnqueueUnavailableError,
  ingestionEnqueueService,
} from "./ingestion-enqueue.service.js";

function dedupeCompanySourceIds(companySourceIds: string[]): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const id of companySourceIds) {
    if (!seen.has(id)) {
      seen.add(id);
      deduped.push(id);
    }
  }

  return deduped;
}

export function parseBatchIngestionCompanySourceIds(
  companySourceIds: unknown,
): string[] | "invalid" | "too_many" {
  if (!Array.isArray(companySourceIds) || companySourceIds.length === 0) {
    return "invalid";
  }

  const parsed: string[] = [];
  for (const id of companySourceIds) {
    if (typeof id !== "string" || id.trim().length === 0) {
      return "invalid";
    }
    parsed.push(id);
  }

  const deduped = dedupeCompanySourceIds(parsed);
  if (deduped.length > BATCH_INGESTION_MAX_SOURCES) {
    return "too_many";
  }

  return deduped;
}

function toFailedRow(
  companySourceId: string,
  code: string,
  error: string,
  source?: {
    companyId: string;
    company: { name: string };
    provider: string;
    externalId: string;
    displayName: string | null;
  },
): BatchIngestionFailedRowResult {
  return {
    companySourceId,
    status: "failed",
    code,
    error,
    ingestionRunId: null,
    ...(source !== undefined
      ? {
          companyId: source.companyId,
          companyName: source.company.name,
          provider: source.provider,
          externalId: source.externalId,
          displayName: source.displayName,
        }
      : {}),
  };
}

export const ingestionBatchEnqueueService = {
  async batchEnqueueCompanySourceIngestion(
    companySourceIds: unknown,
    options?: { triggeredBy?: string },
  ): Promise<BatchEnqueueIngestionResult | "invalid" | "too_many"> {
    const parsed = parseBatchIngestionCompanySourceIds(companySourceIds);
    if (parsed === "invalid" || parsed === "too_many") {
      return parsed;
    }

    const records = await companySourceRepository.findCompanySourcesByIds(parsed);
    const sourceById = new Map(records.map((record) => [record.id, record]));

    const results: BatchIngestionRowResult[] = [];

    for (const companySourceId of parsed) {
      const source = sourceById.get(companySourceId);
      if (source === undefined) {
        results.push(
          toFailedRow(
            companySourceId,
            "COMPANY_SOURCE_NOT_FOUND",
            `Company source "${companySourceId}" was not found`,
          ),
        );
        continue;
      }

      if (!source.enabled) {
        results.push(
          toFailedRow(
            companySourceId,
            "COMPANY_SOURCE_DISABLED",
            `Company source "${companySourceId}" is disabled`,
            source,
          ),
        );
        continue;
      }

      try {
        const enqueueResult = await ingestionEnqueueService.enqueueCompanySourceIngestion(
          companySourceId,
          options,
        );

        results.push({
          companySourceId,
          status: "queued",
          companyId: source.companyId,
          companyName: source.company.name,
          provider: source.provider,
          externalId: source.externalId,
          displayName: source.displayName,
          jobId: enqueueResult.jobId,
          queueName: enqueueResult.queueName,
          jobName: enqueueResult.jobName,
          triggeredBy: enqueueResult.triggeredBy,
          ingestionRunId: null,
        });
      } catch (error) {
        if (error instanceof IngestionServiceError) {
          results.push(
            toFailedRow(companySourceId, error.code, error.message, source),
          );
          continue;
        }

        if (error instanceof IngestionEnqueueUnavailableError) {
          results.push(
            toFailedRow(
              companySourceId,
              "QUEUE_UNAVAILABLE",
              error.message,
              source,
            ),
          );
          continue;
        }

        results.push(
          toFailedRow(
            companySourceId,
            "INTERNAL_ERROR",
            error instanceof Error ? error.message : "Failed to enqueue ingestion",
            source,
          ),
        );
      }
    }

    const summary = {
      total: results.length,
      queued: 0,
      failed: 0,
    };

    for (const result of results) {
      if (result.status === "queued") {
        summary.queued += 1;
      } else {
        summary.failed += 1;
      }
    }

    return { summary, results };
  },
};
