import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    discoveredCompanySource: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import { discoveredCompanySourceRepository } from "../discovered-company-source.repository.js";
import {
  DISCOVERED_SOURCE_STATUS_FAILED,
  DISCOVERED_SOURCE_STATUS_PENDING,
} from "../../types/discovered-company-source-status.js";

describe("discoveredCompanySourceRepository.createDiscoveredCompanySource", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.create).mockReset();
  });

  it("creates a discovered source with pending status by default", async () => {
    vi.mocked(prisma.discoveredCompanySource.create).mockResolvedValue({} as never);

    await discoveredCompanySourceRepository.createDiscoveredCompanySource({
      companyId: "company_1",
      companyName: "Acme",
      careersUrl: "https://acme.com/careers",
      provider: "greenhouse",
      externalId: "acme",
      sourceUrl: "https://boards.greenhouse.io/acme",
      confidence: 0.9,
      evidence: { matchedUrls: ["https://boards.greenhouse.io/acme"] },
    });

    expect(prisma.discoveredCompanySource.create).toHaveBeenCalledWith({
      data: {
        companyId: "company_1",
        companyName: "Acme",
        websiteUrl: null,
        careersUrl: "https://acme.com/careers",
        provider: "greenhouse",
        externalId: "acme",
        sourceUrl: "https://boards.greenhouse.io/acme",
        confidence: 0.9,
        evidence: { matchedUrls: ["https://boards.greenhouse.io/acme"] },
        status: DISCOVERED_SOURCE_STATUS_PENDING,
      },
    });
  });
});

describe("discoveredCompanySourceRepository.findByCompanyProviderExternalId", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockReset();
  });

  it("queries by companyId, provider, and externalId", async () => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockResolvedValue(null);

    await discoveredCompanySourceRepository.findByCompanyProviderExternalId({
      companyId: "company_1",
      provider: "greenhouse",
      externalId: "acme",
    });

    expect(prisma.discoveredCompanySource.findFirst).toHaveBeenCalledWith({
      where: {
        companyId: "company_1",
        provider: "greenhouse",
        externalId: "acme",
      },
      orderBy: { createdAt: "desc" },
    });
  });
});

describe("discoveredCompanySourceRepository.findByProviderExternalId", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockReset();
  });

  it("queries by provider and externalId", async () => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockResolvedValue(null);

    await discoveredCompanySourceRepository.findByProviderExternalId({
      provider: "greenhouse",
      externalId: "acme",
    });

    expect(prisma.discoveredCompanySource.findFirst).toHaveBeenCalledWith({
      where: {
        provider: "greenhouse",
        externalId: "acme",
      },
      orderBy: { createdAt: "desc" },
    });
  });

  it("filters by status when provided", async () => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockResolvedValue(null);

    await discoveredCompanySourceRepository.findByProviderExternalId({
      provider: "lever",
      externalId: "acme",
      status: DISCOVERED_SOURCE_STATUS_PENDING,
    });

    expect(prisma.discoveredCompanySource.findFirst).toHaveBeenCalledWith({
      where: {
        provider: "lever",
        externalId: "acme",
        status: DISCOVERED_SOURCE_STATUS_PENDING,
      },
      orderBy: { createdAt: "desc" },
    });
  });
});

describe("discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockReset();
  });

  it("lists sources for the company ordered by createdAt desc", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId(
      "company_1",
    );

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: { companyId: "company_1" },
      orderBy: { createdAt: "desc" },
    });
  });

  it("filters by status when provided", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.listDiscoveredCompanySourcesByCompanyId(
      "company_1",
      { status: DISCOVERED_SOURCE_STATUS_PENDING },
    );

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: {
        companyId: "company_1",
        status: DISCOVERED_SOURCE_STATUS_PENDING,
      },
      orderBy: { createdAt: "desc" },
    });
  });
});

describe("discoveredCompanySourceRepository.listDiscoveredCompanySourcesByStatus", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockReset();
  });

  it("lists sources by status ordered by createdAt desc", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.listDiscoveredCompanySourcesByStatus(
      DISCOVERED_SOURCE_STATUS_PENDING,
    );

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: { status: DISCOVERED_SOURCE_STATUS_PENDING },
      orderBy: { createdAt: "desc" },
    });
  });
});

describe("discoveredCompanySourceRepository.listActionableDiscoveredCompanySources", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockReset();
  });

  it("lists pending and failed discoveries with a companyId", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.listActionableDiscoveredCompanySources();

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: {
        status: {
          in: [DISCOVERED_SOURCE_STATUS_PENDING, DISCOVERED_SOURCE_STATUS_FAILED],
        },
        companyId: { not: null },
      },
      orderBy: { createdAt: "desc" },
    });
  });

  it("applies a limit when provided", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.listActionableDiscoveredCompanySources({ limit: 25 });

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: {
        status: {
          in: [DISCOVERED_SOURCE_STATUS_PENDING, DISCOVERED_SOURCE_STATUS_FAILED],
        },
        companyId: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
  });
});

describe("discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockReset();
  });

  it("returns an empty array without querying when ids is empty", async () => {
    const result = await discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds([]);

    expect(result).toEqual([]);
    expect(prisma.discoveredCompanySource.findMany).not.toHaveBeenCalled();
  });

  it("queries by id list", async () => {
    vi.mocked(prisma.discoveredCompanySource.findMany).mockResolvedValue([]);

    await discoveredCompanySourceRepository.findDiscoveredCompanySourcesByIds(["disc_1", "disc_2"]);

    expect(prisma.discoveredCompanySource.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["disc_1", "disc_2"] } },
    });
  });
});

describe("discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockReset();
  });

  it("queries by id and companyId", async () => {
    vi.mocked(prisma.discoveredCompanySource.findFirst).mockResolvedValue(null);

    await discoveredCompanySourceRepository.findDiscoveredCompanySourceByIdAndCompanyId({
      id: "disc_1",
      companyId: "company_1",
    });

    expect(prisma.discoveredCompanySource.findFirst).toHaveBeenCalledWith({
      where: {
        id: "disc_1",
        companyId: "company_1",
      },
    });
  });
});

describe("discoveredCompanySourceRepository.updateDiscoveredCompanySource", () => {
  beforeEach(() => {
    vi.mocked(prisma.discoveredCompanySource.update).mockReset();
  });

  it("updates status, errorMessage, convertedCompanySourceId, and pending refresh fields", async () => {
    vi.mocked(prisma.discoveredCompanySource.update).mockResolvedValue({} as never);

    await discoveredCompanySourceRepository.updateDiscoveredCompanySource("disc_1", {
      status: "converted",
      convertedCompanySourceId: "src_1",
      errorMessage: null,
      confidence: 0.95,
      evidence: { matchedUrls: ["https://boards.greenhouse.io/acme"] },
      sourceUrl: "https://boards.greenhouse.io/acme",
      careersUrl: "https://acme.example/careers",
    });

    expect(prisma.discoveredCompanySource.update).toHaveBeenCalledWith({
      where: { id: "disc_1" },
      data: {
        status: "converted",
        convertedCompanySourceId: "src_1",
        errorMessage: null,
        confidence: 0.95,
        evidence: { matchedUrls: ["https://boards.greenhouse.io/acme"] },
        sourceUrl: "https://boards.greenhouse.io/acme",
        careersUrl: "https://acme.example/careers",
      },
    });
  });
});
