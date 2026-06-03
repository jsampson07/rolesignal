import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    findByCompanyProviderExternalId: vi.fn(),
    createCompanySource: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { CompanySourceRegistrationError } from "../company-source-registration.errors.js";
import { companySourceRegistrationService } from "../company-source-registration.service.js";

const companyId = "company_stripe";
const company = {
  id: companyId,
  name: "Stripe",
  slug: "stripe",
  websiteUrl: "https://stripe.com",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const existingSource = {
  id: "src_existing",
  companyId,
  provider: "greenhouse",
  externalId: "stripe",
  displayName: "Stripe Greenhouse board",
  enabled: false,
  lastSuccessfulRunAt: new Date("2026-05-01T00:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-05-01T00:00:00.000Z"),
};

describe("companySourceRegistrationService.registerGreenhouseSource", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockReset();
    vi.mocked(companySourceRepository.createCompanySource).mockReset();
  });

  it("throws when the company does not exist", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(null);

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId: "missing",
        input: "stripe",
      }),
    ).rejects.toMatchObject({
      name: "CompanySourceRegistrationError",
      code: "COMPANY_NOT_FOUND",
    });

    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("throws for invalid source input", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId,
        input: "bad token",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_SOURCE_INPUT",
    });
  });

  it("throws for unsupported provider URLs", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId,
        input: "https://jobs.lever.co/acme",
      }),
    ).rejects.toMatchObject({
      code: "UNSUPPORTED_PROVIDER",
    });
  });

  it("reuses an existing company source without mutating it", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      existingSource,
    );

    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: "https://boards.greenhouse.io/stripe",
    });

    expect(result).toEqual({
      id: existingSource.id,
      companyId,
      provider: "greenhouse",
      externalId: "stripe",
      displayName: existingSource.displayName,
      enabled: false,
      outcome: "reused",
    });
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("creates a new company source with a default display name", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingSource,
      id: "src_new",
      displayName: "Stripe Greenhouse board",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: "stripe",
    });

    expect(companySourceRepository.createCompanySource).toHaveBeenCalledWith({
      companyId,
      provider: "greenhouse",
      externalId: "stripe",
      displayName: "Stripe Greenhouse board",
      enabled: true,
    });
    expect(result).toMatchObject({
      id: "src_new",
      companyId,
      provider: "greenhouse",
      externalId: "stripe",
      displayName: "Stripe Greenhouse board",
      enabled: true,
      outcome: "created",
    });
  });
});
