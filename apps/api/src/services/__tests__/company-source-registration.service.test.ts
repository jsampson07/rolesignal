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

vi.mock("../../connectors/greenhouse/greenhouse.connector.js", () => ({
  verifyGreenhouseBoard: vi.fn(),
}));

vi.mock("../../connectors/lever/lever.connector.js", () => ({
  verifyLeverSite: vi.fn(),
}));

vi.mock("../../connectors/ashby/ashby.connector.js", () => ({
  verifyAshbyJobBoard: vi.fn(),
}));

import { AtsConnectorError } from "../../connectors/errors.js";
import { verifyAshbyJobBoard } from "../../connectors/ashby/ashby.connector.js";
import { verifyGreenhouseBoard } from "../../connectors/greenhouse/greenhouse.connector.js";
import { verifyLeverSite } from "../../connectors/lever/lever.connector.js";
import { companyRepository } from "../../repositories/company.repository.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import {
  ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE,
  GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
  LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE,
} from "../company-source-registration.errors.js";
import { companySourceRegistrationService } from "../company-source-registration.service.js";

const companyId = "company_stripe";
const company = {
  id: companyId,
  name: "Stripe",
  slug: "stripe",
  websiteUrl: "https://stripe.com",
  careersUrl: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const existingGreenhouseSource = {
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

const existingLeverSource = {
  id: "src_lever_existing",
  companyId,
  provider: "lever",
  externalId: "acme",
  displayName: "Stripe Lever site",
  enabled: false,
  lastSuccessfulRunAt: new Date("2026-05-01T00:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-05-01T00:00:00.000Z"),
};

const existingAshbySource = {
  id: "src_ashby_existing",
  companyId,
  provider: "ashby",
  externalId: "exampleco",
  displayName: "Stripe Ashby job board",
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
    vi.mocked(verifyGreenhouseBoard).mockReset();
    vi.mocked(verifyGreenhouseBoard).mockResolvedValue(undefined);
    vi.mocked(verifyLeverSite).mockReset();
    vi.mocked(verifyLeverSite).mockResolvedValue(undefined);
    vi.mocked(verifyAshbyJobBoard).mockReset();
    vi.mocked(verifyAshbyJobBoard).mockResolvedValue(undefined);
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

    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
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

    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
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

    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
  });

  it("reuses an existing company source without calling Greenhouse verification", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      existingGreenhouseSource,
    );

    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: "https://boards.greenhouse.io/stripe",
    });

    expect(result).toEqual({
      id: existingGreenhouseSource.id,
      companyId,
      provider: "greenhouse",
      externalId: "stripe",
      displayName: existingGreenhouseSource.displayName,
      enabled: false,
      outcome: "reused",
    });
    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("verifies Greenhouse and creates a new company source with a default display name", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingGreenhouseSource,
      id: "src_new",
      displayName: "Stripe Greenhouse board",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: "stripe",
    });

    expect(verifyGreenhouseBoard).toHaveBeenCalledWith("stripe");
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

  it("does not create a source when Greenhouse verification fails for a nonexistent board", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyGreenhouseBoard).mockRejectedValue(
      new AtsConnectorError({
        code: "HTTP_404",
        message: 'Greenhouse jobs request failed with status 404 for board "nonexistentboardxyz123"',
        retryable: false,
      }),
    );

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId,
        input: "nonexistentboardxyz123",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(verifyGreenhouseBoard).toHaveBeenCalledWith("nonexistentboardxyz123");
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("does not create a source when Greenhouse verification fails due to a network error", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyGreenhouseBoard).mockRejectedValue(
      new AtsConnectorError({
        code: "NETWORK_ERROR",
        message: 'Failed to fetch Greenhouse jobs for board "stripe"',
        retryable: true,
      }),
    );

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId,
        input: "stripe",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("does not create a source when Greenhouse verification fails due to an invalid payload", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyGreenhouseBoard).mockRejectedValue(
      new AtsConnectorError({
        code: "PARSE_ERROR",
        message: 'Greenhouse jobs response must include a "jobs" array',
        retryable: false,
      }),
    );

    await expect(
      companySourceRegistrationService.registerGreenhouseSource({
        companyId,
        input: "stripe",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
    });

    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("creates a source when verification accepts a zero-job board response", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyGreenhouseBoard).mockResolvedValue(undefined);
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingGreenhouseSource,
      id: "src_test_board",
      externalId: "test",
      displayName: "Stripe Greenhouse board",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: "test",
    });

    expect(verifyGreenhouseBoard).toHaveBeenCalledWith("test");
    expect(companySourceRepository.createCompanySource).toHaveBeenCalled();
    expect(result.outcome).toBe("created");
  });
});

describe("companySourceRegistrationService.registerCompanySource (Lever)", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockReset();
    vi.mocked(companySourceRepository.createCompanySource).mockReset();
    vi.mocked(verifyGreenhouseBoard).mockReset();
    vi.mocked(verifyGreenhouseBoard).mockResolvedValue(undefined);
    vi.mocked(verifyLeverSite).mockReset();
    vi.mocked(verifyLeverSite).mockResolvedValue(undefined);
    vi.mocked(verifyAshbyJobBoard).mockReset();
    vi.mocked(verifyAshbyJobBoard).mockResolvedValue(undefined);
  });

  it("defaults to Greenhouse when provider is omitted", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingGreenhouseSource,
      id: "src_new",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: "stripe",
    });

    expect(verifyGreenhouseBoard).toHaveBeenCalledWith("stripe");
    expect(verifyLeverSite).not.toHaveBeenCalled();
  });

  it("throws for invalid Lever source input", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "bad token",
        provider: "lever",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_SOURCE_INPUT",
    });

    expect(verifyLeverSite).not.toHaveBeenCalled();
  });

  it("reuses an existing Lever source without calling verification", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      existingLeverSource,
    );

    const result = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: "https://jobs.lever.co/acme",
      provider: "lever",
    });

    expect(result).toEqual({
      id: existingLeverSource.id,
      companyId,
      provider: "lever",
      externalId: "acme",
      displayName: existingLeverSource.displayName,
      enabled: false,
      outcome: "reused",
    });
    expect(verifyLeverSite).not.toHaveBeenCalled();
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("verifies Lever and creates a new company source with a default display name", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingLeverSource,
      id: "src_lever_new",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    const result = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: "acme",
      provider: "lever",
    });

    expect(verifyLeverSite).toHaveBeenCalledWith("acme");
    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
    expect(companySourceRepository.createCompanySource).toHaveBeenCalledWith({
      companyId,
      provider: "lever",
      externalId: "acme",
      displayName: "Stripe Lever site",
      enabled: true,
    });
    expect(result).toMatchObject({
      id: "src_lever_new",
      companyId,
      provider: "lever",
      externalId: "acme",
      displayName: "Stripe Lever site",
      enabled: true,
      outcome: "created",
    });
  });

  it("does not create a source when Lever verification fails", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyLeverSite).mockRejectedValue(
      new AtsConnectorError({
        code: "HTTP_404",
        message: 'Lever postings request failed with status 404 for site "nonexistentsitexyz123"',
        retryable: false,
      }),
    );

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "nonexistentsitexyz123",
        provider: "lever",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(verifyLeverSite).toHaveBeenCalledWith("nonexistentsitexyz123");
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("does not create a source when Lever verification fails due to a network error", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyLeverSite).mockRejectedValue(
      new AtsConnectorError({
        code: "NETWORK_ERROR",
        message: 'Failed to fetch Lever postings for site "acme"',
        retryable: true,
      }),
    );

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "acme",
        provider: "lever",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });
});

describe("companySourceRegistrationService.registerCompanySource (Ashby)", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockReset();
    vi.mocked(companySourceRepository.createCompanySource).mockReset();
    vi.mocked(verifyGreenhouseBoard).mockReset();
    vi.mocked(verifyGreenhouseBoard).mockResolvedValue(undefined);
    vi.mocked(verifyLeverSite).mockReset();
    vi.mocked(verifyLeverSite).mockResolvedValue(undefined);
    vi.mocked(verifyAshbyJobBoard).mockReset();
    vi.mocked(verifyAshbyJobBoard).mockResolvedValue(undefined);
  });

  it("throws for invalid Ashby source input", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "bad token",
        provider: "ashby",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_SOURCE_INPUT",
    });

    expect(verifyAshbyJobBoard).not.toHaveBeenCalled();
  });

  it("reuses an existing Ashby source without calling verification", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      existingAshbySource,
    );

    const result = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: "https://jobs.ashbyhq.com/exampleco",
      provider: "ashby",
    });

    expect(result).toEqual({
      id: existingAshbySource.id,
      companyId,
      provider: "ashby",
      externalId: "exampleco",
      displayName: existingAshbySource.displayName,
      enabled: false,
      outcome: "reused",
    });
    expect(verifyAshbyJobBoard).not.toHaveBeenCalled();
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("verifies Ashby and creates a new company source with a default display name", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(companySourceRepository.createCompanySource).mockResolvedValue({
      ...existingAshbySource,
      id: "src_ashby_new",
      enabled: true,
      lastSuccessfulRunAt: null,
    });

    const result = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: "exampleco",
      provider: "ashby",
    });

    expect(verifyAshbyJobBoard).toHaveBeenCalledWith("exampleco");
    expect(verifyGreenhouseBoard).not.toHaveBeenCalled();
    expect(verifyLeverSite).not.toHaveBeenCalled();
    expect(companySourceRepository.createCompanySource).toHaveBeenCalledWith({
      companyId,
      provider: "ashby",
      externalId: "exampleco",
      displayName: "Stripe Ashby job board",
      enabled: true,
    });
    expect(result).toMatchObject({
      id: "src_ashby_new",
      companyId,
      provider: "ashby",
      externalId: "exampleco",
      displayName: "Stripe Ashby job board",
      enabled: true,
      outcome: "created",
    });
  });

  it("does not create a source when Ashby verification fails", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyAshbyJobBoard).mockRejectedValue(
      new AtsConnectorError({
        code: "HTTP_404",
        message: 'Ashby job board request failed with status 404 for job board "nonexistentboardxyz123"',
        retryable: false,
      }),
    );

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "nonexistentboardxyz123",
        provider: "ashby",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(verifyAshbyJobBoard).toHaveBeenCalledWith("nonexistentboardxyz123");
    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });

  it("does not create a source when Ashby verification fails due to a network error", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.findByCompanyProviderExternalId).mockResolvedValue(
      null,
    );
    vi.mocked(verifyAshbyJobBoard).mockRejectedValue(
      new AtsConnectorError({
        code: "NETWORK_ERROR",
        message: 'Failed to fetch Ashby jobs for job board "exampleco"',
        retryable: true,
      }),
    );

    await expect(
      companySourceRegistrationService.registerCompanySource({
        companyId,
        input: "exampleco",
        provider: "ashby",
      }),
    ).rejects.toMatchObject({
      code: "SOURCE_VERIFICATION_FAILED",
      message: ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE,
    });

    expect(companySourceRepository.createCompanySource).not.toHaveBeenCalled();
  });
});
