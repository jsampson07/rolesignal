import type { AtsProvider } from "../connectors/types.js";
import { CareersPageFetchError, fetchCareersPageHtml } from "../source-discovery/careers-page-fetcher.js";
import { scanCareersPageHtml } from "../source-discovery/scan-careers-page.js";
import type { RawDiscoveredCandidate } from "../source-discovery/source-candidate.types.js";
import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { discoveredCompanySourceRepository } from "../repositories/discovered-company-source.repository.js";
import {
  DISCOVERED_SOURCE_STATUS_CONVERTED,
  DISCOVERED_SOURCE_STATUS_FAILED,
  DISCOVERED_SOURCE_STATUS_PENDING,
  DISCOVERED_SOURCE_STATUS_REJECTED,
} from "../types/discovered-company-source-status.js";
import type {
  RunSourceDiscoveryResult,
  SourceDiscoveryCandidateResult,
  SourceDiscoverySkippedCandidate,
  SourceDiscoverySkipReason,
} from "../types/source-discovery.types.js";
import { SourceDiscoveryError } from "./source-discovery.errors.js";

type FetchFn = typeof fetch;

type PersistCandidateResult =
  | { kind: "candidate"; value: SourceDiscoveryCandidateResult }
  | { kind: "skipped"; value: SourceDiscoverySkippedCandidate };

function buildEvidence(params: {
  scanUrl: string;
  scannedAt: Date;
  candidate: RawDiscoveredCandidate;
}) {
  return {
    scanUrl: params.scanUrl,
    scannedAt: params.scannedAt.toISOString(),
    matchedUrls: params.candidate.matchedUrls,
    matchTypes: params.candidate.matchTypes,
  };
}

function skipReasonFromStatus(status: string): SourceDiscoverySkipReason | null {
  if (status === DISCOVERED_SOURCE_STATUS_REJECTED) {
    return "rejected";
  }

  if (status === DISCOVERED_SOURCE_STATUS_CONVERTED) {
    return "converted";
  }

  if (status === DISCOVERED_SOURCE_STATUS_FAILED) {
    return "failed";
  }

  return null;
}

async function persistCandidate(params: {
  company: {
    id: string;
    name: string;
    websiteUrl: string | null;
    careersUrl: string | null;
  };
  scanUrl: string;
  scannedAt: Date;
  candidate: RawDiscoveredCandidate;
}): Promise<PersistCandidateResult> {
  const { company, scanUrl, scannedAt, candidate } = params;

  const verifiedSource = await companySourceRepository.findByCompanyProviderExternalId({
    companyId: company.id,
    provider: candidate.provider,
    externalId: candidate.externalId,
  });

  if (verifiedSource !== null) {
    return {
      kind: "skipped",
      value: {
        provider: candidate.provider,
        externalId: candidate.externalId,
        reason: "already_registered",
      },
    };
  }

  const existing = await discoveredCompanySourceRepository.findByCompanyProviderExternalId({
    companyId: company.id,
    provider: candidate.provider,
    externalId: candidate.externalId,
  });

  const evidence = buildEvidence({ scanUrl, scannedAt, candidate });

  if (existing !== null) {
    const skipReason = skipReasonFromStatus(existing.status);
    if (skipReason !== null) {
      return {
        kind: "skipped",
        value: {
          provider: candidate.provider,
          externalId: candidate.externalId,
          reason: skipReason,
        },
      };
    }

    if (existing.status === DISCOVERED_SOURCE_STATUS_PENDING) {
      const updated = await discoveredCompanySourceRepository.updateDiscoveredCompanySource(
        existing.id,
        {
          confidence: candidate.confidence,
          evidence,
          sourceUrl: candidate.sourceUrl,
          careersUrl: company.careersUrl,
        },
      );

      return {
        kind: "candidate",
        value: {
          id: updated.id,
          provider: updated.provider as AtsProvider,
          externalId: updated.externalId,
          sourceUrl: updated.sourceUrl,
          status: updated.status as typeof DISCOVERED_SOURCE_STATUS_PENDING,
          confidence: updated.confidence,
          outcome: "updated",
        },
      };
    }
  }

  const created = await discoveredCompanySourceRepository.createDiscoveredCompanySource({
    companyId: company.id,
    companyName: company.name,
    websiteUrl: company.websiteUrl,
    careersUrl: company.careersUrl,
    provider: candidate.provider,
    externalId: candidate.externalId,
    sourceUrl: candidate.sourceUrl,
    confidence: candidate.confidence,
    evidence,
    status: DISCOVERED_SOURCE_STATUS_PENDING,
  });

  return {
    kind: "candidate",
    value: {
      id: created.id,
      provider: created.provider as AtsProvider,
      externalId: created.externalId,
      sourceUrl: created.sourceUrl,
      status: created.status as typeof DISCOVERED_SOURCE_STATUS_PENDING,
      confidence: created.confidence,
      outcome: "created",
    },
  };
}

export const sourceDiscoveryService = {
  async runDiscoveryForCompany(
    companyId: string,
    deps?: { fetchFn?: FetchFn },
  ): Promise<RunSourceDiscoveryResult> {
    const company = await companyRepository.findById(companyId);
    if (company === null) {
      throw new SourceDiscoveryError(
        "COMPANY_NOT_FOUND",
        `Company "${companyId}" was not found`,
      );
    }

    if (company.careersUrl === null || company.careersUrl.trim().length === 0) {
      throw new SourceDiscoveryError(
        "MISSING_CAREERS_URL",
        `Company "${companyId}" does not have a careers URL`,
      );
    }

    let fetched;
    try {
      fetched = await fetchCareersPageHtml(company.careersUrl, {
        fetchFn: deps?.fetchFn,
      });
    } catch (error) {
      if (error instanceof CareersPageFetchError) {
        throw new SourceDiscoveryError(
          "CAREERS_PAGE_FETCH_FAILED",
          error.message,
        );
      }

      throw error;
    }

    const rawCandidates = scanCareersPageHtml(fetched.html);
    const candidates: SourceDiscoveryCandidateResult[] = [];
    const skipped: SourceDiscoverySkippedCandidate[] = [];

    for (const candidate of rawCandidates) {
      const result = await persistCandidate({
        company,
        scanUrl: fetched.finalUrl,
        scannedAt: fetched.fetchedAt,
        candidate,
      });

      if (result.kind === "candidate") {
        candidates.push(result.value);
      } else {
        skipped.push(result.value);
      }
    }

    return {
      companyId: company.id,
      careersUrl: company.careersUrl,
      scannedAt: fetched.fetchedAt.toISOString(),
      candidates,
      skipped,
    };
  },
};
