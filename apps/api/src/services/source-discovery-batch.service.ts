import type { Company, SourceDiscoveryRun } from "@prisma/client";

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
import {
  SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL,
  SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES,
} from "../types/source-discovery-batch.types.js";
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
    companyIds: parseStoredCompanyIds(run.companyIds),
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

function parseStoredCompanyIds(value: unknown): string[] | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (!Array.isArray(value)) {
    return null;
  }

  const ids: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0) {
      ids.push(item);
    }
  }

  return ids.length > 0 ? ids : null;
}

function hasNonEmptyCareersUrl(company: Pick<Company, "careersUrl">): boolean {
  return company.careersUrl !== null && company.careersUrl.trim().length > 0;
}

function dedupeCompanyIds(companyIds: string[]): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const id of companyIds) {
    if (seen.has(id)) {
      continue;
    }

    seen.add(id);
    deduped.push(id);
  }

  return deduped;
}

function resolveScope(scope?: SourceDiscoveryBatchScope): SourceDiscoveryBatchScope {
  if (scope === undefined || scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL) {
    return SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL;
  }

  if (scope === SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES) {
    return SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES;
  }

  throw new SourceDiscoveryBatchError(
    "INVALID_SCOPE",
    `Unsupported batch scope "${scope}"`,
  );
}

async function validateSelectedCompanyIds(
  companyIds: unknown,
): Promise<string[]> {
  if (!Array.isArray(companyIds) || companyIds.length === 0) {
    throw new SourceDiscoveryBatchError(
      "INVALID_COMPANY_IDS",
      "Selected batch runs require a non-empty companyIds array",
    );
  }

  const rawIds: string[] = [];
  for (const item of companyIds) {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new SourceDiscoveryBatchError(
        "INVALID_COMPANY_IDS",
        "companyIds must be an array of non-empty strings",
      );
    }

    rawIds.push(item.trim());
  }

  const dedupedIds = dedupeCompanyIds(rawIds);
  const companies = await companyRepository.findByIds(dedupedIds);
  const companiesById = new Map(companies.map((company) => [company.id, company]));

  const unknownIds = dedupedIds.filter((id) => !companiesById.has(id));
  if (unknownIds.length > 0) {
    throw new SourceDiscoveryBatchError(
      "UNKNOWN_COMPANY_IDS",
      `Unknown company IDs: ${unknownIds.join(", ")}`,
    );
  }

  const ineligibleCompanies = dedupedIds
    .map((id) => companiesById.get(id)!)
    .filter((company) => !hasNonEmptyCareersUrl(company));

  if (ineligibleCompanies.length > 0) {
    const labels = ineligibleCompanies.map((company) => `${company.name} (${company.id})`);
    throw new SourceDiscoveryBatchError(
      "INELIGIBLE_COMPANY_IDS",
      `Selected companies must have a careers URL: ${labels.join(", ")}`,
    );
  }

  return dedupedIds;
}

async function loadEligibleCompanies() {
  const companies = await companyRepository.findAllWithCareersUrl();
  return companies.filter(
    (company) =>
      company.careersUrl !== null && company.careersUrl.trim().length > 0,
  );
}

async function loadCompaniesForRun(run: SourceDiscoveryRun): Promise<Company[]> {
  if (run.scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL) {
    return loadEligibleCompanies();
  }

  if (run.scope === SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES) {
    const companyIds = parseStoredCompanyIds(run.companyIds);
    if (companyIds === null || companyIds.length === 0) {
      throw new SourceDiscoveryBatchError(
        "INVALID_REQUEST",
        "Selected batch run is missing companyIds",
      );
    }

    const companies = await companyRepository.findByIds(companyIds);
    const companiesById = new Map(companies.map((company) => [company.id, company]));

    return companyIds
      .map((id) => companiesById.get(id))
      .filter((company): company is Company => company !== undefined)
      .filter(hasNonEmptyCareersUrl);
  }

  throw new SourceDiscoveryBatchError(
    "INVALID_SCOPE",
    `Unsupported batch scope "${run.scope}"`,
  );
}

export const sourceDiscoveryBatchService = {
  toRunResponse,

  async createBatchRun(options?: {
    scope?: SourceDiscoveryBatchScope;
    companyIds?: unknown;
    triggeredBy?: string;
  }): Promise<CreateSourceDiscoveryBatchRunResponse> {
    const scope = resolveScope(options?.scope);
    const triggeredBy = options?.triggeredBy?.trim() || "admin";

    if (
      scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL &&
      options?.companyIds !== undefined
    ) {
      throw new SourceDiscoveryBatchError(
        "INVALID_REQUEST",
        "companyIds cannot be provided for all-scope batch runs",
      );
    }

    let validatedCompanyIds: string[] | null = null;
    if (scope === SOURCE_DISCOVERY_BATCH_SCOPE_SELECTED_COMPANIES) {
      if (options?.companyIds === undefined) {
        throw new SourceDiscoveryBatchError(
          "INVALID_REQUEST",
          "Selected batch runs require companyIds",
        );
      }

      validatedCompanyIds = await validateSelectedCompanyIds(options.companyIds);
    }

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
      companyIds: validatedCompanyIds,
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
      const companies = await loadCompaniesForRun(run);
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
