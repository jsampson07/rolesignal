import type { AtsProvider } from "../connectors/types.js";
import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { discoveredCompanySourceRepository } from "../repositories/discovered-company-source.repository.js";
import {
  companySourceRegistrationService,
  type RegisterCompanySourceResult,
} from "./company-source-registration.service.js";
import { CompanySourceRegistrationError } from "./company-source-registration.errors.js";
import {
  DISCOVERED_SOURCE_STATUS_CONVERTED,
  DISCOVERED_SOURCE_STATUS_FAILED,
  DISCOVERED_SOURCE_STATUS_PENDING,
  DISCOVERED_SOURCE_STATUS_REJECTED,
  type DiscoveredCompanySourceStatus,
} from "../types/discovered-company-source-status.js";
import type {
  ConvertDiscoveredCompanySourceResult,
  DiscoveredCompanySourceResponse,
  ListDiscoveredCompanySourcesResult,
  RejectDiscoveredCompanySourceResult,
} from "../types/discovered-company-source-response.types.js";
import type {
  BulkConvertDiscoveriesResponse,
  BulkConvertDiscoveryRowResult,
  ListActionableDiscoveredCompanySourcesResult,
} from "../types/source-discovery-bulk-convert.types.js";
import {
  ACTIONABLE_DISCOVERIES_DEFAULT_LIMIT,
  BULK_CONVERT_MAX_DISCOVERIES,
} from "../types/source-discovery-bulk-convert.types.js";
import { SourceDiscoveryReviewError } from "./source-discovery-review.errors.js";

const VALID_STATUS_FILTERS: ReadonlySet<DiscoveredCompanySourceStatus> = new Set([
  DISCOVERED_SOURCE_STATUS_PENDING,
  DISCOVERED_SOURCE_STATUS_REJECTED,
  DISCOVERED_SOURCE_STATUS_CONVERTED,
  DISCOVERED_SOURCE_STATUS_FAILED,
]);

type DiscoveredCompanySourceRecord = {
  id: string;
  companyId: string | null;
  companyName: string | null;
  websiteUrl: string | null;
  careersUrl: string | null;
  provider: string;
  externalId: string;
  sourceUrl: string;
  status: string;
  confidence: number;
  evidence: unknown;
  errorMessage: string | null;
  convertedCompanySourceId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toDiscoveredCompanySourceResponse(
  record: DiscoveredCompanySourceRecord,
): DiscoveredCompanySourceResponse {
  return {
    id: record.id,
    companyId: record.companyId,
    companyName: record.companyName,
    websiteUrl: record.websiteUrl,
    careersUrl: record.careersUrl,
    provider: record.provider as AtsProvider,
    externalId: record.externalId,
    sourceUrl: record.sourceUrl,
    status: record.status as DiscoveredCompanySourceStatus,
    confidence: record.confidence,
    evidence: record.evidence,
    errorMessage: record.errorMessage,
    convertedCompanySourceId: record.convertedCompanySourceId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toRegistrationResultFromCompanySource(source: {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
}): RegisterCompanySourceResult {
  return {
    id: source.id,
    companyId: source.companyId,
    provider: source.provider as AtsProvider,
    externalId: source.externalId,
    displayName: source.displayName,
    enabled: source.enabled,
    outcome: "reused",
  };
}

async function assertCompanyExists(companyId: string): Promise<void> {
  const company = await companyRepository.findById(companyId);
  if (company === null) {
    throw new SourceDiscoveryReviewError(
      "COMPANY_NOT_FOUND",
      `Company "${companyId}" was not found`,
    );
  }
}

async function getScopedDiscovery(
  companyId: string,
  discoveryId: string,
): Promise<DiscoveredCompanySourceRecord> {
  const discovery =
    await discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId({
      id: discoveryId,
      companyId,
    });

  if (discovery === null) {
    throw new SourceDiscoveryReviewError(
      "DISCOVERY_NOT_FOUND",
      `Discovered source "${discoveryId}" was not found`,
    );
  }

  return discovery;
}

function parseStatusFilter(status: string | undefined): string | undefined {
  if (status === undefined) {
    return undefined;
  }

  if (!VALID_STATUS_FILTERS.has(status as DiscoveredCompanySourceStatus)) {
    throw new SourceDiscoveryReviewError(
      "INVALID_STATUS_FILTER",
      `Invalid status filter "${status}". Expected one of: pending, rejected, converted, failed`,
    );
  }

  return status;
}

function dedupeDiscoveryIds(discoveryIds: string[]): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const id of discoveryIds) {
    if (!seen.has(id)) {
      seen.add(id);
      deduped.push(id);
    }
  }

  return deduped;
}

function parseBulkConvertDiscoveryIds(
  discoveryIds: unknown,
): string[] | "invalid" | "too_many" {
  if (!Array.isArray(discoveryIds) || discoveryIds.length === 0) {
    return "invalid";
  }

  const parsed: string[] = [];
  for (const id of discoveryIds) {
    if (typeof id !== "string" || id.trim().length === 0) {
      return "invalid";
    }
    parsed.push(id);
  }

  const deduped = dedupeDiscoveryIds(parsed);
  if (deduped.length > BULK_CONVERT_MAX_DISCOVERIES) {
    return "too_many";
  }

  return deduped;
}

function parseActionableListLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit) || limit <= 0) {
    return ACTIONABLE_DISCOVERIES_DEFAULT_LIMIT;
  }

  return Math.min(Math.floor(limit), ACTIONABLE_DISCOVERIES_DEFAULT_LIMIT);
}

async function convertDiscoveryRecord(
  discovery: DiscoveredCompanySourceRecord,
  options?: { expectedCompanyId?: string },
): Promise<ConvertDiscoveredCompanySourceResult> {
  if (options?.expectedCompanyId !== undefined && discovery.companyId !== options.expectedCompanyId) {
    throw new SourceDiscoveryReviewError(
      "DISCOVERY_NOT_FOUND",
      `Discovered source "${discovery.id}" was not found`,
    );
  }

  if (discovery.companyId === null) {
    throw new SourceDiscoveryReviewError(
      "DISCOVERY_NOT_ACTIONABLE",
      `Discovered source "${discovery.id}" is not linked to a company and cannot be converted`,
    );
  }

  const companyId = discovery.companyId;
  const discoveryId = discovery.id;

  if (discovery.status === DISCOVERED_SOURCE_STATUS_REJECTED) {
    throw new SourceDiscoveryReviewError(
      "DISCOVERY_NOT_ACTIONABLE",
      `Discovered source "${discoveryId}" has been rejected and cannot be converted`,
    );
  }

  if (
    discovery.status === DISCOVERED_SOURCE_STATUS_CONVERTED &&
    discovery.convertedCompanySourceId !== null
  ) {
    const linkedSource = await companySourceRepository.getCompanySourceByIdAndCompanyId({
      id: discovery.convertedCompanySourceId,
      companyId,
    });

    if (linkedSource === null) {
      throw new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_FOUND",
        `Linked company source for discovered source "${discoveryId}" was not found`,
      );
    }

    return {
      discovery: toDiscoveredCompanySourceResponse(discovery),
      companySource: toRegistrationResultFromCompanySource(linkedSource),
    };
  }

  let registrationResult: RegisterCompanySourceResult;
  try {
    registrationResult = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: discovery.sourceUrl,
      provider: discovery.provider as AtsProvider,
    });
  } catch (error) {
    if (error instanceof CompanySourceRegistrationError) {
      await discoveredCompanySourceRepository.updateDiscoveredCompanySource(discoveryId, {
        status: DISCOVERED_SOURCE_STATUS_PENDING,
        errorMessage: error.message,
      });
    }

    throw error;
  }

  try {
    const updated = await discoveredCompanySourceRepository.updateDiscoveredCompanySource(
      discoveryId,
      {
        status: DISCOVERED_SOURCE_STATUS_CONVERTED,
        convertedCompanySourceId: registrationResult.id,
        errorMessage: null,
      },
    );

    return {
      discovery: toDiscoveredCompanySourceResponse(updated),
      companySource: registrationResult,
    };
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      throw new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_ACTIONABLE",
        `Discovered source "${discoveryId}" cannot be linked because another discovery is already linked to this company source`,
      );
    }

    throw error;
  }
}

function toBulkFailedResult(
  discoveryId: string,
  code: string,
  error: string,
  discovery?: DiscoveredCompanySourceRecord,
): BulkConvertDiscoveryRowResult {
  return {
    discoveryId,
    status: "failed",
    code,
    error,
    ...(discovery !== undefined
      ? { discovery: toDiscoveredCompanySourceResponse(discovery) }
      : {}),
  };
}

async function convertDiscoveryRecordForBulk(
  discoveryId: string,
  discoveryById: Map<string, DiscoveredCompanySourceRecord>,
): Promise<BulkConvertDiscoveryRowResult> {
  const discovery = discoveryById.get(discoveryId);
  if (discovery === undefined) {
    return toBulkFailedResult(
      discoveryId,
      "DISCOVERY_NOT_FOUND",
      `Discovered source "${discoveryId}" was not found`,
    );
  }

  try {
    const result = await convertDiscoveryRecord(discovery);
    return {
      discoveryId,
      status: "succeeded",
      outcome: result.companySource.outcome,
      discovery: result.discovery,
      companySource: result.companySource,
    };
  } catch (error) {
    if (error instanceof SourceDiscoveryReviewError) {
      const refreshed =
        await discoveredCompanySourceRepository.findDiscoveredCompanySourceById(discoveryId);
      return toBulkFailedResult(
        discoveryId,
        error.code,
        error.message,
        refreshed ?? discovery,
      );
    }

    if (error instanceof CompanySourceRegistrationError) {
      const refreshed =
        await discoveredCompanySourceRepository.findDiscoveredCompanySourceById(discoveryId);
      return toBulkFailedResult(
        discoveryId,
        error.code,
        error.message,
        refreshed ?? discovery,
      );
    }

    const refreshed =
      await discoveredCompanySourceRepository.findDiscoveredCompanySourceById(discoveryId);
    return toBulkFailedResult(
      discoveryId,
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Conversion failed",
      refreshed ?? discovery,
    );
  }
}

export const sourceDiscoveryReviewService = {
  async listDiscoveries(
    companyId: string,
    options?: { status?: string },
  ): Promise<ListDiscoveredCompanySourcesResult> {
    await assertCompanyExists(companyId);

    const status = parseStatusFilter(options?.status);
    const records =
      await discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId(
        companyId,
        status !== undefined ? { status } : undefined,
      );

    return {
      discoveries: records.map(toDiscoveredCompanySourceResponse),
    };
  },

  async listActionableDiscoveries(
    options?: { limit?: number },
  ): Promise<ListActionableDiscoveredCompanySourcesResult> {
    const limit = parseActionableListLimit(options?.limit);
    const records =
      await discoveredCompanySourceRepository.listActionableDiscoveredCompanySources({
        limit,
      });

    return {
      discoveries: records.map(toDiscoveredCompanySourceResponse),
    };
  },

  async rejectDiscovery(
    companyId: string,
    discoveryId: string,
  ): Promise<RejectDiscoveredCompanySourceResult> {
    await assertCompanyExists(companyId);

    const discovery = await getScopedDiscovery(companyId, discoveryId);

    if (discovery.status === DISCOVERED_SOURCE_STATUS_REJECTED) {
      return { discovery: toDiscoveredCompanySourceResponse(discovery) };
    }

    if (discovery.status === DISCOVERED_SOURCE_STATUS_CONVERTED) {
      throw new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_ACTIONABLE",
        `Discovered source "${discoveryId}" has already been converted and cannot be rejected`,
      );
    }

    const updated = await discoveredCompanySourceRepository.updateDiscoveredCompanySource(
      discoveryId,
      {
        status: DISCOVERED_SOURCE_STATUS_REJECTED,
        errorMessage: null,
      },
    );

    return { discovery: toDiscoveredCompanySourceResponse(updated) };
  },

  async convertDiscovery(
    companyId: string,
    discoveryId: string,
  ): Promise<ConvertDiscoveredCompanySourceResult> {
    await assertCompanyExists(companyId);

    const discovery = await getScopedDiscovery(companyId, discoveryId);
    return convertDiscoveryRecord(discovery, { expectedCompanyId: companyId });
  },

  async bulkConvertDiscoveries(
    discoveryIds: unknown,
  ): Promise<BulkConvertDiscoveriesResponse | "invalid" | "too_many"> {
    const parsed = parseBulkConvertDiscoveryIds(discoveryIds);
    if (parsed === "invalid" || parsed === "too_many") {
      return parsed;
    }

    const records = await discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds(
      parsed,
    );
    const discoveryById = new Map(records.map((record) => [record.id, record]));

    const results: BulkConvertDiscoveryRowResult[] = [];
    for (const discoveryId of parsed) {
      const result = await convertDiscoveryRecordForBulk(discoveryId, discoveryById);
      results.push(result);
    }

    const summary = {
      total: results.length,
      succeeded: 0,
      failed: 0,
      created: 0,
      reused: 0,
    };

    for (const result of results) {
      if (result.status === "succeeded") {
        summary.succeeded += 1;
        if (result.outcome === "created") {
          summary.created += 1;
        } else {
          summary.reused += 1;
        }
      } else {
        summary.failed += 1;
      }
    }

    return { summary, results };
  },
};

export { parseBulkConvertDiscoveryIds };
