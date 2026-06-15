import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    getCompanySourceByIdAndCompanyId: vi.fn(),
  },
}));

vi.mock("../../repositories/discovered-company-source.repository.js", () => ({
  discoveredCompanySourceRepository: {
    listDiscoveredCompanySourcesByCompanyId: vi.fn(),
    listActionableDiscoveredCompanySources: vi.fn(),
    findDiscoveredCompanySourcesByIds: vi.fn(),
    findDiscoveredCompanySourceByIdAndCompanyId: vi.fn(),
    findDiscoveredCompanySourceById: vi.fn(),
    updateDiscoveredCompanySource: vi.fn(),
  },
}));

vi.mock("../company-source-registration.service.js", () => ({
  companySourceRegistrationService: {
    registerCompanySource: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { discoveredCompanySourceRepository } from "../../repositories/discovered-company-source.repository.js";
import {
  GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
} from "../company-source-registration.errors.js";
import { CompanySourceRegistrationError } from "../company-source-registration.errors.js";
import { companySourceRegistrationService } from "../company-source-registration.service.js";
import { sourceDiscoveryReviewService } from "../source-discovery-review.service.js";
import { SourceDiscoveryReviewError } from "../source-discovery-review.errors.js";

const companyId = "company_acme";
const discoveryId = "disc_1";
const now = new Date("2026-06-13T12:00:00.000Z");

const company = {
  id: companyId,
  name: "Acme Corp",
  slug: "acme-corp",
  websiteUrl: "https://acme.example",
  careersUrl: "https://acme.example/careers",
  createdAt: now,
  updatedAt: now,
};

const pendingDiscovery = {
  id: discoveryId,
  companyId,
  companyName: company.name,
  websiteUrl: company.websiteUrl,
  careersUrl: company.careersUrl,
  provider: "greenhouse",
  externalId: "acme",
  sourceUrl: "https://boards.greenhouse.io/acme",
  status: "pending",
  confidence: 0.95,
  evidence: { matchedUrls: ["https://boards.greenhouse.io/acme"] },
  errorMessage: null,
  convertedCompanySourceId: null,
  createdAt: now,
  updatedAt: now,
};

const companySource = {
  id: "src_1",
  companyId,
  provider: "greenhouse",
  externalId: "acme",
  displayName: "Acme Corp Greenhouse board",
  enabled: true,
  lastSuccessfulRunAt: null,
  createdAt: now,
  updatedAt: now,
};

describe("sourceDiscoveryReviewService.listDiscoveries", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId).mockReset();
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
  });

  it("returns discoveries for the company", async () => {
    vi.mocked(discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId).mockResolvedValue(
      [pendingDiscovery],
    );

    const result = await sourceDiscoveryReviewService.listDiscoveries(companyId);

    expect(result.discoveries).toHaveLength(1);
    expect(result.discoveries[0]).toMatchObject({
      id: discoveryId,
      provider: "greenhouse",
      status: "pending",
    });
    expect(
      discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId,
    ).toHaveBeenCalledWith(companyId, undefined);
  });

  it("passes an optional status filter", async () => {
    vi.mocked(discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId).mockResolvedValue(
      [],
    );

    await sourceDiscoveryReviewService.listDiscoveries(companyId, { status: "pending" });

    expect(
      discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId,
    ).toHaveBeenCalledWith(companyId, { status: "pending" });
  });

  it("throws when the company does not exist", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(null);

    await expect(sourceDiscoveryReviewService.listDiscoveries(companyId)).rejects.toMatchObject({
      code: "COMPANY_NOT_FOUND",
    });
  });

  it("throws for an invalid status filter", async () => {
    await expect(
      sourceDiscoveryReviewService.listDiscoveries(companyId, { status: "bogus" }),
    ).rejects.toMatchObject({
      code: "INVALID_STATUS_FILTER",
    });
  });
});

describe("sourceDiscoveryReviewService.rejectDiscovery", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockReset();
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
  });

  it("rejects a pending discovery", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      pendingDiscovery,
    );
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "rejected",
    });

    const result = await sourceDiscoveryReviewService.rejectDiscovery(companyId, discoveryId);

    expect(result.discovery.status).toBe("rejected");
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).toHaveBeenCalledWith(
      discoveryId,
      {
        status: "rejected",
        errorMessage: null,
      },
    );
  });

  it("rejects a failed discovery", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue({
      ...pendingDiscovery,
      status: "failed",
      errorMessage: "Previous failure",
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "rejected",
      errorMessage: null,
    });

    const result = await sourceDiscoveryReviewService.rejectDiscovery(companyId, discoveryId);

    expect(result.discovery.status).toBe("rejected");
  });

  it("returns idempotently for an already-rejected discovery", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue({
      ...pendingDiscovery,
      status: "rejected",
    });

    const result = await sourceDiscoveryReviewService.rejectDiscovery(companyId, discoveryId);

    expect(result.discovery.status).toBe("rejected");
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).not.toHaveBeenCalled();
  });

  it("throws when rejecting a converted discovery", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });

    await expect(
      sourceDiscoveryReviewService.rejectDiscovery(companyId, discoveryId),
    ).rejects.toMatchObject({
      code: "DISCOVERY_NOT_ACTIONABLE",
    });
  });

  it("throws when the discovery is not found", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      null,
    );

    await expect(
      sourceDiscoveryReviewService.rejectDiscovery(companyId, discoveryId),
    ).rejects.toMatchObject({
      code: "DISCOVERY_NOT_FOUND",
    });
  });
});

describe("sourceDiscoveryReviewService.convertDiscovery", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockReset();
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockReset();
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
  });

  it("converts a pending discovery through registration", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      pendingDiscovery,
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue({
      id: companySource.id,
      companyId,
      provider: "greenhouse",
      externalId: "acme",
      displayName: companySource.displayName,
      enabled: true,
      outcome: "created",
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });

    const result = await sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId);

    expect(companySourceRegistrationService.registerCompanySource).toHaveBeenCalledWith({
      companyId,
      input: pendingDiscovery.sourceUrl,
      provider: "greenhouse",
    });
    expect(result.companySource.outcome).toBe("created");
    expect(result.discovery.status).toBe("converted");
    expect(result.discovery.convertedCompanySourceId).toBe(companySource.id);
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).toHaveBeenCalledWith(
      discoveryId,
      {
        status: "converted",
        convertedCompanySourceId: companySource.id,
        errorMessage: null,
      },
    );
  });

  it("reuses an existing company source instead of creating a duplicate", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      pendingDiscovery,
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue({
      id: companySource.id,
      companyId,
      provider: "greenhouse",
      externalId: "acme",
      displayName: companySource.displayName,
      enabled: true,
      outcome: "reused",
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });

    const result = await sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId);

    expect(result.companySource.outcome).toBe("reused");
    expect(result.discovery.convertedCompanySourceId).toBe(companySource.id);
  });

  it("returns idempotently for an already-converted discovery without re-running registration", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(
      companySource,
    );

    const result = await sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId);

    expect(result.discovery.status).toBe("converted");
    expect(result.companySource).toMatchObject({
      id: companySource.id,
      outcome: "reused",
    });
    expect(companySourceRegistrationService.registerCompanySource).not.toHaveBeenCalled();
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).not.toHaveBeenCalled();
  });

  it("throws when converting a rejected discovery", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue({
      ...pendingDiscovery,
      status: "rejected",
    });

    await expect(
      sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId),
    ).rejects.toMatchObject({
      code: "DISCOVERY_NOT_ACTIONABLE",
    });

    expect(companySourceRegistrationService.registerCompanySource).not.toHaveBeenCalled();
  });

  it("leaves the discovery pending with errorMessage when verification fails", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      pendingDiscovery,
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
      ),
    );
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "pending",
      errorMessage: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    await expect(
      sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId),
    ).rejects.toBeInstanceOf(CompanySourceRegistrationError);

    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).toHaveBeenCalledWith(
      discoveryId,
      {
        status: "pending",
        errorMessage: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
      },
    );
  });

  it("does not call ingestion during conversion", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockResolvedValue(
      pendingDiscovery,
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue({
      id: companySource.id,
      companyId,
      provider: "greenhouse",
      externalId: "acme",
      displayName: companySource.displayName,
      enabled: true,
      outcome: "created",
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });

    await sourceDiscoveryReviewService.convertDiscovery(companyId, discoveryId);

    expect(companySourceRegistrationService.registerCompanySource).toHaveBeenCalledTimes(1);
    expect(Object.keys(companySourceRegistrationService)).toEqual(["registerCompanySource"]);
  });
});

describe("sourceDiscoveryReviewService error types", () => {
  it("uses SourceDiscoveryReviewError for review-specific failures", () => {
    const error = new SourceDiscoveryReviewError("DISCOVERY_NOT_FOUND", "missing");

    expect(error).toBeInstanceOf(SourceDiscoveryReviewError);
    expect(error.code).toBe("DISCOVERY_NOT_FOUND");
  });
});

describe("sourceDiscoveryReviewService.listActionableDiscoveries", () => {
  beforeEach(() => {
    vi.mocked(discoveredCompanySourceRepository.listActionableDiscoveredCompanySources).mockReset();
  });

  it("returns pending and failed discoveries across companies", async () => {
    vi.mocked(
      discoveredCompanySourceRepository.listActionableDiscoveredCompanySources,
    ).mockResolvedValue([pendingDiscovery]);

    const result = await sourceDiscoveryReviewService.listActionableDiscoveries();

    expect(result.discoveries).toHaveLength(1);
    expect(
      discoveredCompanySourceRepository.listActionableDiscoveredCompanySources,
    ).toHaveBeenCalledWith({ limit: 500 });
  });
});

describe("sourceDiscoveryReviewService.bulkConvertDiscoveries", () => {
  beforeEach(() => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockReset();
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceById).mockReset();
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockReset();
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockReset();
  });

  it("returns invalid for an empty discoveryIds array", async () => {
    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([]);

    expect(result).toBe("invalid");
  });

  it("returns too_many when discoveryIds exceed the max", async () => {
    const ids = Array.from({ length: 101 }, (_, index) => `disc_${index}`);

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries(ids);

    expect(result).toBe("too_many");
  });

  it("converts multiple discoveries with per-item results", async () => {
    const discoveryTwo = {
      ...pendingDiscovery,
      id: "disc_2",
      companyId: "company_other",
      externalId: "other",
      sourceUrl: "https://boards.greenhouse.io/other",
    };

    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockResolvedValue(
      [pendingDiscovery, discoveryTwo],
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource)
      .mockResolvedValueOnce({
        id: companySource.id,
        companyId,
        provider: "greenhouse",
        externalId: "acme",
        displayName: companySource.displayName,
        enabled: true,
        outcome: "created",
      })
      .mockResolvedValueOnce({
        id: "src_2",
        companyId: "company_other",
        provider: "greenhouse",
        externalId: "other",
        displayName: "Other Greenhouse board",
        enabled: true,
        outcome: "created",
      });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource)
      .mockResolvedValueOnce({
        ...pendingDiscovery,
        status: "converted",
        convertedCompanySourceId: companySource.id,
      })
      .mockResolvedValueOnce({
        ...discoveryTwo,
        status: "converted",
        convertedCompanySourceId: "src_2",
      });

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([
      discoveryId,
      "disc_2",
    ]);

    expect(result).toMatchObject({
      summary: {
        total: 2,
        succeeded: 2,
        failed: 0,
        created: 2,
        reused: 0,
      },
    });
    expect(companySourceRegistrationService.registerCompanySource).toHaveBeenCalledTimes(2);
  });

  it("returns failed items without aborting the rest", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockResolvedValue(
      [pendingDiscovery],
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
      ),
    );
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "pending",
      errorMessage: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourceById).mockResolvedValue({
      ...pendingDiscovery,
      status: "pending",
      errorMessage: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([discoveryId]);

    expect(result).toMatchObject({
      summary: { total: 1, succeeded: 0, failed: 1, created: 0, reused: 0 },
    });
    if (result === "invalid" || result === "too_many") {
      throw new Error("expected bulk convert result");
    }
    expect(result.results[0]).toMatchObject({
      discoveryId,
      status: "failed",
      code: "SOURCE_VERIFICATION_FAILED",
    });
  });

  it("returns failed for rejected discoveries submitted manually", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockResolvedValue([
      { ...pendingDiscovery, status: "rejected" },
    ]);

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([discoveryId]);

    expect(result).toMatchObject({
      summary: { total: 1, succeeded: 0, failed: 1 },
    });
    if (result === "invalid" || result === "too_many") {
      throw new Error("expected bulk convert result");
    }
    expect(result.results[0]).toMatchObject({
      status: "failed",
      code: "DISCOVERY_NOT_ACTIONABLE",
    });
    expect(companySourceRegistrationService.registerCompanySource).not.toHaveBeenCalled();
  });

  it("returns succeeded/reused for already-converted discoveries", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockResolvedValue([
      {
        ...pendingDiscovery,
        status: "converted",
        convertedCompanySourceId: companySource.id,
      },
    ]);
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(
      companySource,
    );

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([discoveryId]);

    expect(result).toMatchObject({
      summary: { total: 1, succeeded: 1, failed: 0, reused: 1, created: 0 },
    });
    expect(companySourceRegistrationService.registerCompanySource).not.toHaveBeenCalled();
  });

  it("deduplicates discovery IDs before processing", async () => {
    vi.mocked(discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds).mockResolvedValue(
      [pendingDiscovery],
    );
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue({
      id: companySource.id,
      companyId,
      provider: "greenhouse",
      externalId: "acme",
      displayName: companySource.displayName,
      enabled: true,
      outcome: "created",
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      ...pendingDiscovery,
      status: "converted",
      convertedCompanySourceId: companySource.id,
    });

    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries([
      discoveryId,
      discoveryId,
    ]);

    expect(result).toMatchObject({ summary: { total: 1, succeeded: 1 } });
    expect(companySourceRegistrationService.registerCompanySource).toHaveBeenCalledTimes(1);
  });
});
