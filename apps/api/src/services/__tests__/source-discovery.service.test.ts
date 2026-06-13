import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    findByCompanyProviderExternalId: vi.fn(),
  },
}));

vi.mock("../../repositories/discovered-company-source.repository.js", () => ({
  discoveredCompanySourceRepository: {
    findByCompanyProviderExternalId: vi.fn(),
    createDiscoveredCompanySource: vi.fn(),
    updateDiscoveredCompanySource: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { discoveredCompanySourceRepository } from "../../repositories/discovered-company-source.repository.js";
import { sourceDiscoveryService } from "../source-discovery.service.js";
import { SourceDiscoveryError } from "../source-discovery.errors.js";

const companyId = "company_acme";
const company = {
  id: companyId,
  name: "Acme Corp",
  slug: "acme-corp",
  websiteUrl: "https://acme.example",
  careersUrl: "https://acme.example/careers",
  createdAt: new Date("2026-06-01T00:00:00.000Z"),
  updatedAt: new Date("2026-06-01T00:00:00.000Z"),
};

const greenhouseHtml = `
  <a href="https://boards.greenhouse.io/acme">Jobs</a>
`;

function mockFetch(html: string) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    url: company.careersUrl,
    headers: {
      get: () => null,
    },
    text: async () => html,
  } as unknown as Response);
}

describe("sourceDiscoveryService.runDiscoveryForCompany", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockReset();
    vi.mocked(discoveredCompanySourceRepository.findByCompanyProviderExternalId).mockReset();
    vi.mocked(discoveredCompanySourceRepository.createDiscoveredCompanySource).mockReset();
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockReset();

    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(null);
    vi.mocked(discoveredCompanySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
  });

  it("creates pending discovered candidates", async () => {
    vi.mocked(discoveredCompanySourceRepository.createDiscoveredCompanySource).mockResolvedValue({
      id: "disc_1",
      companyId,
      companyName: company.name,
      websiteUrl: company.websiteUrl,
      careersUrl: company.careersUrl,
      provider: "greenhouse",
      externalId: "acme",
      sourceUrl: "https://boards.greenhouse.io/acme",
      status: "pending",
      confidence: 0.95,
      evidence: {},
      errorMessage: null,
      convertedCompanySourceId: null,
      createdAt: new Date("2026-06-13T00:00:00.000Z"),
      updatedAt: new Date("2026-06-13T00:00:00.000Z"),
    });

    const result = await sourceDiscoveryService.runDiscoveryForCompany(companyId, {
      fetchFn: mockFetch(greenhouseHtml),
    });

    expect(result.companyId).toBe(companyId);
    expect(result.careersUrl).toBe(company.careersUrl);
    expect(result.candidates).toEqual([
      expect.objectContaining({
        id: "disc_1",
        provider: "greenhouse",
        externalId: "acme",
        status: "pending",
        outcome: "created",
      }),
    ]);
    expect(result.skipped).toEqual([]);
    expect(discoveredCompanySourceRepository.createDiscoveredCompanySource).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId,
        provider: "greenhouse",
        externalId: "acme",
        sourceUrl: "https://boards.greenhouse.io/acme",
        status: "pending",
      }),
    );
    expect(companySourceRepository.findByCompanyProviderExternalId).toHaveBeenCalled();
  });

  it("updates existing pending candidates on repeated scans", async () => {
    vi.mocked(discoveredCompanySourceRepository.findByCompanyProviderExternalId).mockResolvedValue({
      id: "disc_existing",
      companyId,
      companyName: company.name,
      websiteUrl: company.websiteUrl,
      careersUrl: company.careersUrl,
      provider: "greenhouse",
      externalId: "acme",
      sourceUrl: "https://boards.greenhouse.io/acme",
      status: "pending",
      confidence: 0.8,
      evidence: { matchedUrls: ["old"] },
      errorMessage: null,
      convertedCompanySourceId: null,
      createdAt: new Date("2026-06-12T00:00:00.000Z"),
      updatedAt: new Date("2026-06-12T00:00:00.000Z"),
    });
    vi.mocked(discoveredCompanySourceRepository.updateDiscoveredCompanySource).mockResolvedValue({
      id: "disc_existing",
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
      createdAt: new Date("2026-06-12T00:00:00.000Z"),
      updatedAt: new Date("2026-06-13T00:00:00.000Z"),
    });

    const result = await sourceDiscoveryService.runDiscoveryForCompany(companyId, {
      fetchFn: mockFetch(greenhouseHtml),
    });

    expect(result.candidates).toEqual([
      expect.objectContaining({
        id: "disc_existing",
        outcome: "updated",
      }),
    ]);
    expect(discoveredCompanySourceRepository.createDiscoveredCompanySource).not.toHaveBeenCalled();
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).toHaveBeenCalledWith(
      "disc_existing",
      expect.objectContaining({
        confidence: 0.95,
        sourceUrl: "https://boards.greenhouse.io/acme",
      }),
    );
  });

  it("skips rejected and converted candidates without updating them", async () => {
    vi.mocked(discoveredCompanySourceRepository.findByCompanyProviderExternalId).mockResolvedValue({
      id: "disc_rejected",
      companyId,
      companyName: company.name,
      websiteUrl: company.websiteUrl,
      careersUrl: company.careersUrl,
      provider: "greenhouse",
      externalId: "acme",
      sourceUrl: "https://boards.greenhouse.io/acme",
      status: "rejected",
      confidence: 0.95,
      evidence: null,
      errorMessage: null,
      convertedCompanySourceId: null,
      createdAt: new Date("2026-06-12T00:00:00.000Z"),
      updatedAt: new Date("2026-06-12T00:00:00.000Z"),
    });

    const result = await sourceDiscoveryService.runDiscoveryForCompany(companyId, {
      fetchFn: mockFetch(greenhouseHtml),
    });

    expect(result.candidates).toEqual([]);
    expect(result.skipped).toEqual([
      {
        provider: "greenhouse",
        externalId: "acme",
        reason: "rejected",
      },
    ]);
    expect(discoveredCompanySourceRepository.createDiscoveredCompanySource).not.toHaveBeenCalled();
    expect(discoveredCompanySourceRepository.updateDiscoveredCompanySource).not.toHaveBeenCalled();
  });

  it("skips candidates already represented by a verified CompanySource", async () => {
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue({
      id: "src_1",
      companyId,
      provider: "greenhouse",
      externalId: "acme",
      displayName: "Acme Greenhouse board",
      enabled: true,
      lastSuccessfulRunAt: null,
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
      updatedAt: new Date("2026-06-01T00:00:00.000Z"),
    });

    const result = await sourceDiscoveryService.runDiscoveryForCompany(companyId, {
      fetchFn: mockFetch(greenhouseHtml),
    });

    expect(result.candidates).toEqual([]);
    expect(result.skipped).toEqual([
      {
        provider: "greenhouse",
        externalId: "acme",
        reason: "already_registered",
      },
    ]);
    expect(discoveredCompanySourceRepository.createDiscoveredCompanySource).not.toHaveBeenCalled();
  });

  it("throws when the company is missing", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(null);

    await expect(sourceDiscoveryService.runDiscoveryForCompany(companyId)).rejects.toMatchObject({
      code: "COMPANY_NOT_FOUND",
    });
  });

  it("throws when the company has no careers URL", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue({
      ...company,
      careersUrl: null,
    });

    await expect(sourceDiscoveryService.runDiscoveryForCompany(companyId)).rejects.toMatchObject({
      code: "MISSING_CAREERS_URL",
    });
  });

  it("throws when the careers page fetch fails", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      url: company.careersUrl,
      headers: { get: () => null },
      text: async () => "error",
    } as unknown as Response);

    await expect(
      sourceDiscoveryService.runDiscoveryForCompany(companyId, { fetchFn }),
    ).rejects.toBeInstanceOf(SourceDiscoveryError);

    await expect(
      sourceDiscoveryService.runDiscoveryForCompany(companyId, { fetchFn }),
    ).rejects.toMatchObject({
      code: "CAREERS_PAGE_FETCH_FAILED",
    });
  });
});
