import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    listCompanySourcesByCompanyId: vi.fn(),
    getCompanySourceByIdAndCompanyId: vi.fn(),
    updateCompanySource: vi.fn(),
  },
}));

vi.mock("../../repositories/ingestion-run.repository.js", () => ({
  ingestionRunRepository: {
    getLatestRunsByCompanySourceIds: vi.fn(),
    getLatestFailedRunsByCompanySourceIds: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { ingestionRunRepository } from "../../repositories/ingestion-run.repository.js";
import { CompanySourceManagementError } from "../company-source-management.errors.js";
import {
  companySourceManagementService,
  parseUpdateCompanySourceBody,
} from "../company-source-management.service.js";

const companyId = "company_stripe";
const sourceId = "src_abc";

const company = {
  id: companyId,
  name: "Stripe",
  slug: "stripe",
  websiteUrl: "https://stripe.com",
  careersUrl: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const fixedNow = new Date("2026-06-10T12:00:00.000Z");

const sourceRecord = {
  id: sourceId,
  companyId,
  provider: "greenhouse",
  externalId: "stripe",
  displayName: "Stripe Greenhouse board",
  enabled: true,
  lastSuccessfulRunAt: new Date("2026-06-10T11:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-05-01T00:00:00.000Z"),
};

const healthySourceResponse = {
  ...sourceRecord,
  healthStatus: "healthy" as const,
  healthLabel: "Healthy",
  lastRunAt: new Date("2026-06-10T11:00:00.000Z"),
  lastRunStatus: "success",
  lastFailureAt: null,
  lastFailureMessage: null,
  isStale: false,
  staleAfter: new Date("2026-06-10T13:00:00.000Z"),
};

function mockHealthyRunSnapshots(sourceIds: string[]): void {
  const latestRuns = new Map(
    sourceIds.map((id) => [
      id,
      {
        companySourceId: id,
        status: "success",
        startedAt: new Date("2026-06-10T11:00:00.000Z"),
        finishedAt: new Date("2026-06-10T11:00:00.000Z"),
        errorMessage: null,
      },
    ]),
  );

  vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockResolvedValue(
    latestRuns,
  );
  vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockResolvedValue(
    new Map(),
  );
}

describe("parseUpdateCompanySourceBody", () => {
  it("accepts enabled and displayName updates", () => {
    expect(parseUpdateCompanySourceBody({ enabled: false, displayName: "  Board  " })).toEqual({
      enabled: false,
      displayName: "Board",
    });
  });

  it("maps an empty displayName string to null", () => {
    expect(parseUpdateCompanySourceBody({ displayName: "   " })).toEqual({
      displayName: null,
    });
  });

  it("returns null when no editable fields are provided", () => {
    expect(parseUpdateCompanySourceBody({})).toBeNull();
    expect(parseUpdateCompanySourceBody({ provider: "greenhouse" })).toBeNull();
  });

  it("returns null for invalid field types", () => {
    expect(parseUpdateCompanySourceBody({ enabled: "false" })).toBeNull();
    expect(parseUpdateCompanySourceBody({ displayName: 1 })).toBeNull();
  });

  it("returns null when displayName exceeds the max length", () => {
    expect(parseUpdateCompanySourceBody({ displayName: "a".repeat(257) })).toBeNull();
  });
});

describe("companySourceManagementService.listCompanySources", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.listCompanySourcesByCompanyId).mockReset();
    vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockReset();
    vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("throws when the company does not exist", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(null);

    await expect(
      companySourceManagementService.listCompanySources("missing"),
    ).rejects.toMatchObject({
      code: "COMPANY_NOT_FOUND",
    });

    expect(companySourceRepository.listCompanySourcesByCompanyId).not.toHaveBeenCalled();
  });

  it("returns mapped sources for the company", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.listCompanySourcesByCompanyId).mockResolvedValue([
      sourceRecord,
    ]);
    mockHealthyRunSnapshots([sourceId]);

    const result = await companySourceManagementService.listCompanySources(companyId);

    expect(result).toEqual([healthySourceResponse]);
    expect(companySourceRepository.listCompanySourcesByCompanyId).toHaveBeenCalledWith(
      companyId,
    );
  });
});

describe("companySourceManagementService.getCompanySource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockReset();
    vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("throws when the company does not exist", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(null);

    await expect(
      companySourceManagementService.getCompanySource(companyId, sourceId),
    ).rejects.toMatchObject({
      code: "COMPANY_NOT_FOUND",
    });
  });

  it("throws when the source is not found for the company", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(null);

    await expect(
      companySourceManagementService.getCompanySource(companyId, sourceId),
    ).rejects.toMatchObject({
      code: "COMPANY_SOURCE_NOT_FOUND",
    });
  });

  it("returns the scoped source", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(
      sourceRecord,
    );
    mockHealthyRunSnapshots([sourceId]);

    const result = await companySourceManagementService.getCompanySource(companyId, sourceId);

    expect(result).toEqual(healthySourceResponse);
    expect(companySourceRepository.getCompanySourceByIdAndCompanyId).toHaveBeenCalledWith({
      id: sourceId,
      companyId,
    });
  });
});

describe("companySourceManagementService.updateCompanySource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);
    vi.mocked(companyRepository.findById).mockReset();
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockReset();
    vi.mocked(companySourceRepository.updateCompanySource).mockReset();
    vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockReset();
    vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("throws when the source is not found for the company", async () => {
    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(null);

    await expect(
      companySourceManagementService.updateCompanySource(companyId, sourceId, {
        enabled: false,
      }),
    ).rejects.toMatchObject({
      code: "COMPANY_SOURCE_NOT_FOUND",
    });

    expect(companySourceRepository.updateCompanySource).not.toHaveBeenCalled();
  });

  it("updates enabled and displayName", async () => {
    const updated = {
      ...sourceRecord,
      enabled: false,
      displayName: "Stripe board",
      updatedAt: new Date("2026-06-03T00:00:00.000Z"),
    };

    vi.mocked(companyRepository.findById).mockResolvedValue(company);
    vi.mocked(companySourceRepository.getCompanySourceByIdAndCompanyId).mockResolvedValue(
      sourceRecord,
    );
    vi.mocked(companySourceRepository.updateCompanySource).mockResolvedValue(updated);
    mockHealthyRunSnapshots([sourceId]);

    const result = await companySourceManagementService.updateCompanySource(companyId, sourceId, {
      enabled: false,
      displayName: "Stripe board",
    });

    expect(result).toEqual({
      ...healthySourceResponse,
      enabled: false,
      displayName: "Stripe board",
      updatedAt: updated.updatedAt,
      healthStatus: "disabled",
      healthLabel: "Disabled",
      isStale: false,
    });
    expect(companySourceRepository.updateCompanySource).toHaveBeenCalledWith({
      id: sourceId,
      companyId,
      data: { enabled: false, displayName: "Stripe board" },
    });
  });
});
