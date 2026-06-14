import type { SourceDiscoveryRun } from "@prisma/client";

import { companyRepository } from "../repositories/company.repository.js";
import { sourceDiscoveryRunRepository } from "../repositories/source-discovery-run.repository.js";
import type {
  CreateSourceDiscoveryBatchRunResponse,
  GetSourceDiscoveryBatchRunResponse,
  ListSourceDiscoveryBatchRunsResponse,
  SourceDiscoveryBatchScope,
  SourceDiscoveryRunFailureEntry,
  SourceDiscoveryRunResponse,
} from "../types/source-discovery-batch.types.js";
import { SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL } from "../types/source-discovery-batch.types.js";
import type { RunSourceDiscoveryResult } from "../types/source-discovery.types.js";
import { sourceDiscoveryBatchEnqueueService } from "./source-discovery-batch-enqueue.service.js";
import {
  SourceDiscoveryBatchError,
  SourceDiscoveryBatchEnqueueUnavailableError,
} from "./source-discovery-batch.errors.js";
import { SourceDiscoveryError } from "./source-discovery.errors.js";
import { sourceDiscoveryService } from "./source-discovery.service.js";

export const MAX_BATCH_FAILURE_ENTRIES = 50;

type BatchCounters = {
  companiesConsidered: number;
  companiesScanned: number;
  companiesFailed: number;
  companiesSkipped: number;
  candidatesCreated: number;
  candidatesUpdated: number;
  candidatesSkipped: number;
};

function emptyCounters(): BatchCounters {
  return {
    companiesConsidered: 0,
    companiesScanned: 0,
    companiesFailed: 0,
    companiesSkipped: 0,
    candidatesCreated: 0,
    candidatesUpdated: 0,
    candidatesSkipped: 0,
  };
}

function toRunResponse(run: SourceDiscoveryRun): SourceDiscoveryRunResponse {
  return {
    id: run.id,
    status: run.status as SourceDiscoveryRunResponse["status"],
    scope: run.scope as SourceDiscoveryBatchScope,
    triggeredBy: run.triggeredBy,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
    startedAt: run.startedAt?.toISOString() ?? null,
    finishedAt: run.finishedAt?.toISOString() ?? null,
    companiesConsidered: run.companiesConsidered,
    companiesScanned: run.companiesScanned,
    companiesFailed: run.companiesFailed,
    companiesSkipped: run.companiesSkipped,
    candidatesCreated: run.candidatesCreated,
    candidatesUpdated: run.candidatesUpdated,
    candidatesSkipped: run.candidatesSkipped,
    errorMessage: run.errorMessage,
    failures: parseFailures(run.failures),
    queueJobId: run.queueJobId,
  };
}

function parseFailures(value: unknown): SourceDiscoveryRunFailureEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const entries: SourceDiscoveryRunFailureEntry[] = [];

  for (const item of value) {
    if (item === null || typeof item !== "object") {
      continue;
    }

    const record = item as Record<string, unknown>;
    const companyId = record.companyId;
    const companyName = record.companyName;
    const code = record.code;
    const message = record.message;

    if (
      typeof companyId !== "string" ||
      typeof companyName !== "string" ||
      typeof code !== "string" ||
      typeof message !== "string"
    ) {
      continue;
    }

    entries.push({ companyId, companyName, code, message });
  }

  return entries;
}

function applyDiscoveryResult(counters: BatchCounters, result: RunSourceDiscoveryResult): void {
  counters.companiesScanned += 1;

  for (const candidate of result.candidates) {
    if (candidate.outcome === "created") {
      counters.candidatesCreated += 1;
    } else if (candidate.outcome === "updated") {
      counters.candidatesUpdated += 1;
    }
  }

  counters.candidatesSkipped += result.skipped.length;
}

function truncateMessage(message: string, maxLength = 500): string {
  if (message.length <= maxLength) {
    return message;
  }

  return `${message.slice(0, maxLength - 1)}…`;
}

function appendFailure(
  failures: SourceDiscoveryRunFailureEntry[],
  entry: SourceDiscoveryRunFailureEntry,
): void {
  if (failures.length >= MAX_BATCH_FAILURE_ENTRIES) {
    return;
  }

  failures.push({
    companyId: entry.companyId,
    companyName: entry.companyName,
    code: entry.code,
    message: truncateMessage(entry.message),
  });
}

function resolveScope(scope?: SourceDiscoveryBatchScope): SourceDiscoveryBatchScope {
  if (scope === undefined || scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL) {
    return SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL;
  }

  throw new SourceDiscoveryBatchError(
    "INVALID_SCOPE",
    `Unsupported batch scope "${scope}"`,
  );
}

async function loadEligibleCompanies() {
  const companies = await companyRepository.findAllWithCareersUrl();
  return companies.filter(
    (company) =>
      company.careersUrl !== null && company.careersUrl.trim().length > 0,
  );
}

export const sourceDiscoveryBatchService = {
  toRunResponse,

  async createBatchRun(options?: {
    scope?: SourceDiscoveryBatchScope;
    triggeredBy?: string;
  }): Promise<CreateSourceDiscoveryBatchRunResponse> {
    const scope = resolveScope(options?.scope);
    const triggeredBy = options?.triggeredBy?.trim() || "admin";

    const activeRun = await sourceDiscoveryRunRepository.findActiveRun();
    if (activeRun !== null) {
      throw new SourceDiscoveryBatchError(
        "BATCH_ALREADY_RUNNING",
        "A source discovery batch run is already queued or running",
        { activeRun: toRunResponse(activeRun) },
      );
    }

    const run = await sourceDiscoveryRunRepository.createQueuedRun({
      scope,
      triggeredBy,
    });

    try {
      const enqueueResult = await sourceDiscoveryBatchEnqueueService.enqueueBatchRun(run.id, {
        triggeredBy,
      });

      const updatedRun = await sourceDiscoveryRunRepository.setQueueJobId(
        run.id,
        enqueueResult.jobId,
      );

      return { run: toRunResponse(updatedRun) };
    } catch (error) {
      const message =
        error instanceof SourceDiscoveryBatchEnqueueUnavailableError
          ? error.message
          : "Failed to enqueue source discovery batch run";

      await sourceDiscoveryRunRepository.markFailed(run.id, message, new Date());

      if (error instanceof SourceDiscoveryBatchEnqueueUnavailableError) {
        throw error;
      }

      throw new SourceDiscoveryBatchEnqueueUnavailableError(message, { cause: error });
    }
  },

  async getBatchRun(runId: string): Promise<GetSourceDiscoveryBatchRunResponse> {
    const run = await sourceDiscoveryRunRepository.findById(runId);
    if (run === null) {
      throw new SourceDiscoveryBatchError(
        "RUN_NOT_FOUND",
        `Source discovery batch run "${runId}" was not found`,
      );
    }

    return { run: toRunResponse(run) };
  },

  async listBatchRuns(limit?: number): Promise<ListSourceDiscoveryBatchRunsResponse> {
    const runs = await sourceDiscoveryRunRepository.listRecent(limit);
    return { runs: runs.map(toRunResponse) };
  },

  async findActiveBatchRun(): Promise<GetSourceDiscoveryBatchRunResponse | null> {
    const run = await sourceDiscoveryRunRepository.findActiveRun();
    if (run === null) {
      return null;
    }

    return { run: toRunResponse(run) };
  },

  async executeBatchRun(runId: string): Promise<SourceDiscoveryRunResponse> {
    const run = await sourceDiscoveryRunRepository.findById(runId);
    if (run === null) {
      throw new SourceDiscoveryBatchError(
        "RUN_NOT_FOUND",
        `Source discovery batch run "${runId}" was not found`,
      );
    }

    const startedAt = new Date();
    await sourceDiscoveryRunRepository.markRunning(runId, startedAt);

    const counters = emptyCounters();
    const failures: SourceDiscoveryRunFailureEntry[] = [];

    try {
      const companies = await loadEligibleCompanies();
      counters.companiesConsidered = companies.length;

      for (const company of companies) {
        try {
          const result = await sourceDiscoveryService.runDiscoveryForCompany(company.id);
          applyDiscoveryResult(counters, result);
        } catch (error) {
          counters.companiesFailed += 1;

          if (error instanceof SourceDiscoveryError) {
            appendFailure(failures, {
              companyId: company.id,
              companyName: company.name,
              code: error.code,
              message: error.message,
            });
          } else if (error instanceof Error) {
            appendFailure(failures, {
              companyId: company.id,
              companyName: company.name,
              code: "UNEXPECTED_ERROR",
              message: error.message,
            });
          } else {
            appendFailure(failures, {
              companyId: company.id,
              companyName: company.name,
              code: "UNEXPECTED_ERROR",
              message: "An unexpected error occurred",
            });
          }
        }

        await sourceDiscoveryRunRepository.updateProgress(runId, {
          ...counters,
          failures,
        });
      }

      const finishedAt = new Date();
      const completedRun = await sourceDiscoveryRunRepository.markCompleted(
        runId,
        { ...counters, failures },
        finishedAt,
      );

      return toRunResponse(completedRun);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Source discovery batch run failed";
      const failedRun = await sourceDiscoveryRunRepository.markFailed(
        runId,
        truncateMessage(message),
        new Date(),
      );

      return toRunResponse(failedRun);
    }
  },
};
