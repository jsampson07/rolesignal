import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { ingestionRunRepository } from "../repositories/ingestion-run.repository.js";
import type { CompanySourceResponse } from "../types/company-source.types.js";
import type {
  IngestionSourceListItem,
  ListIngestionSourcesResult,
} from "../types/ingestion-batch.types.js";
import { INGESTION_SOURCES_DEFAULT_LIMIT } from "../types/ingestion-batch.types.js";
import type { SourceHealthSummary } from "../types/source-health.types.js";
import { CompanySourceManagementError } from "./company-source-management.errors.js";
import {
  deriveSourceHealthForSource,
  resolveStaleThresholdMs,
} from "./source-health.service.js";

const DISPLAY_NAME_MAX_LENGTH = 256;

export type UpdateCompanySourceInput = {
  enabled?: boolean;
  displayName?: string | null;
};

type CompanySourceRecord = {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type CompanySourceRecordWithCompany = CompanySourceRecord & {
  company: {
    id: string;
    name: string;
    slug: string;
  };
};

function toCompanySourceResponse(
  source: CompanySourceRecord,
  health: SourceHealthSummary,
): CompanySourceResponse {
  return {
    id: source.id,
    companyId: source.companyId,
    provider: source.provider,
    externalId: source.externalId,
    displayName: source.displayName,
    enabled: source.enabled,
    lastSuccessfulRunAt: source.lastSuccessfulRunAt,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
    healthStatus: health.healthStatus,
    healthLabel: health.healthLabel,
    lastRunAt: health.lastRunAt,
    lastRunStatus: health.lastRunStatus,
    lastFailureAt: health.lastFailureAt,
    lastFailureMessage: health.lastFailureMessage,
    isStale: health.isStale,
    staleAfter: health.staleAfter,
  };
}

function toIngestionSourceListItem(
  source: CompanySourceResponse,
  company: CompanySourceRecordWithCompany["company"],
): IngestionSourceListItem {
  return {
    ...source,
    company: {
      id: company.id,
      name: company.name,
      slug: company.slug,
    },
  };
}

function parseIngestionSourcesListLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit) || limit <= 0) {
    return INGESTION_SOURCES_DEFAULT_LIMIT;
  }

  return Math.min(Math.floor(limit), INGESTION_SOURCES_DEFAULT_LIMIT);
}

async function buildCompanySourceResponses(
  sources: CompanySourceRecord[],
): Promise<CompanySourceResponse[]> {
  if (sources.length === 0) {
    return [];
  }

  const sourceIds = sources.map((source) => source.id);
  const staleThresholdMs = resolveStaleThresholdMs();
  const now = new Date();

  const [latestRuns, latestFailedRuns] = await Promise.all([
    ingestionRunRepository.getLatestRunsByCompanySourceIds(sourceIds),
    ingestionRunRepository.getLatestFailedRunsByCompanySourceIds(sourceIds),
  ]);

  return sources.map((source) => {
    const latestRun = latestRuns.get(source.id) ?? null;
    const latestFailedRun = latestFailedRuns.get(source.id) ?? null;

    const health = deriveSourceHealthForSource(
      {
        enabled: source.enabled,
        lastSuccessfulRunAt: source.lastSuccessfulRunAt,
      },
      { latestRun, latestFailedRun },
      { now, staleThresholdMs },
    );

    return toCompanySourceResponse(source, health);
  });
}

async function assertCompanyExists(companyId: string): Promise<void> {
  const company = await companyRepository.findById(companyId);
  if (company === null) {
    throw new CompanySourceManagementError(
      "COMPANY_NOT_FOUND",
      `Company "${companyId}" was not found`,
    );
  }
}

async function getScopedCompanySource(
  companyId: string,
  sourceId: string,
): Promise<CompanySourceResponse> {
  const source = await companySourceRepository.getCompanySourceByIdAndCompanyId({
    id: sourceId,
    companyId,
  });

  if (source === null) {
    throw new CompanySourceManagementError(
      "COMPANY_SOURCE_NOT_FOUND",
      `Company source "${sourceId}" was not found`,
    );
  }

  const [response] = await buildCompanySourceResponses([source]);
  return response!;
}

export function parseUpdateCompanySourceBody(
  body: unknown,
): UpdateCompanySourceInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as { enabled?: unknown; displayName?: unknown };
  const update: UpdateCompanySourceInput = {};
  let hasField = false;

  if ("enabled" in record) {
    if (typeof record.enabled !== "boolean") {
      return null;
    }

    update.enabled = record.enabled;
    hasField = true;
  }

  if ("displayName" in record) {
    const value = record.displayName;
    if (value === null) {
      update.displayName = null;
      hasField = true;
    } else if (typeof value === "string") {
      const trimmed = value.trim();
      update.displayName = trimmed.length > 0 ? trimmed : null;
      hasField = true;
    } else {
      return null;
    }
  }

  if (!hasField) {
    return null;
  }

  if (
    update.displayName !== undefined &&
    update.displayName !== null &&
    update.displayName.length > DISPLAY_NAME_MAX_LENGTH
  ) {
    return null;
  }

  return update;
}

export const companySourceManagementService = {
  async listAllCompanySourcesForIngestion(
    options?: { limit?: number },
  ): Promise<ListIngestionSourcesResult> {
    const limit = parseIngestionSourcesListLimit(options?.limit);
    const records = await companySourceRepository.listAllCompanySources();
    const limitedRecords = records.slice(0, limit);
    const responses = await buildCompanySourceResponses(limitedRecords);

    const sources = limitedRecords.map((record, index) =>
      toIngestionSourceListItem(responses[index]!, record.company),
    );

    return { sources };
  },

  async listCompanySources(companyId: string): Promise<CompanySourceResponse[]> {
    await assertCompanyExists(companyId);

    const sources = await companySourceRepository.listCompanySourcesByCompanyId(companyId);
    return buildCompanySourceResponses(sources);
  },

  async getCompanySource(
    companyId: string,
    sourceId: string,
  ): Promise<CompanySourceResponse> {
    await assertCompanyExists(companyId);
    return getScopedCompanySource(companyId, sourceId);
  },

  async updateCompanySource(
    companyId: string,
    sourceId: string,
    input: UpdateCompanySourceInput,
  ): Promise<CompanySourceResponse> {
    await assertCompanyExists(companyId);
    await getScopedCompanySource(companyId, sourceId);

    const data: { enabled?: boolean; displayName?: string | null } = {};
    if (input.enabled !== undefined) {
      data.enabled = input.enabled;
    }
    if (input.displayName !== undefined) {
      data.displayName = input.displayName;
    }

    const updated = await companySourceRepository.updateCompanySource({
      id: sourceId,
      companyId,
      data,
    });

    const [response] = await buildCompanySourceResponses([updated]);
    return response!;
  },
};
