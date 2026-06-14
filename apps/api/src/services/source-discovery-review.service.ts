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
  },
};
