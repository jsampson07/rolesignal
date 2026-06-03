import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    companySource: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import { companySourceRepository } from "../company-source.repository.js";

describe("companySourceRepository.findByCompanyProviderExternalId", () => {
  beforeEach(() => {
    vi.mocked(prisma.companySource.findUnique).mockReset();
  });

  it("queries by the companyId_provider_externalId unique key", async () => {
    vi.mocked(prisma.companySource.findUnique).mockResolvedValue(null);

    await companySourceRepository.findByCompanyProviderExternalId({
      companyId: "company_1",
      provider: "greenhouse",
      externalId: "stripe",
    });

    expect(prisma.companySource.findUnique).toHaveBeenCalledWith({
      where: {
        companyId_provider_externalId: {
          companyId: "company_1",
          provider: "greenhouse",
          externalId: "stripe",
        },
      },
    });
  });
});

describe("companySourceRepository.listCompanySourcesByCompanyId", () => {
  beforeEach(() => {
    vi.mocked(prisma.companySource.findMany).mockReset();
  });

  it("lists sources for the company ordered by provider and externalId", async () => {
    vi.mocked(prisma.companySource.findMany).mockResolvedValue([]);

    await companySourceRepository.listCompanySourcesByCompanyId("company_1");

    expect(prisma.companySource.findMany).toHaveBeenCalledWith({
      where: { companyId: "company_1" },
      orderBy: [{ provider: "asc" }, { externalId: "asc" }],
    });
  });
});

describe("companySourceRepository.getCompanySourceByIdAndCompanyId", () => {
  beforeEach(() => {
    vi.mocked(prisma.companySource.findFirst).mockReset();
  });

  it("queries by id and companyId", async () => {
    vi.mocked(prisma.companySource.findFirst).mockResolvedValue(null);

    await companySourceRepository.getCompanySourceByIdAndCompanyId({
      id: "src_1",
      companyId: "company_1",
    });

    expect(prisma.companySource.findFirst).toHaveBeenCalledWith({
      where: {
        id: "src_1",
        companyId: "company_1",
      },
    });
  });
});

describe("companySourceRepository.updateCompanySource", () => {
  beforeEach(() => {
    vi.mocked(prisma.companySource.update).mockReset();
  });

  it("updates the provided fields", async () => {
    vi.mocked(prisma.companySource.update).mockResolvedValue({} as never);

    await companySourceRepository.updateCompanySource({
      id: "src_1",
      companyId: "company_1",
      data: { enabled: false, displayName: "Updated board" },
    });

    expect(prisma.companySource.update).toHaveBeenCalledWith({
      where: { id: "src_1" },
      data: { enabled: false, displayName: "Updated board" },
    });
  });
});

describe("companySourceRepository.createCompanySource", () => {
  beforeEach(() => {
    vi.mocked(prisma.companySource.create).mockReset();
  });

  it("creates a company source with the provided fields", async () => {
    vi.mocked(prisma.companySource.create).mockResolvedValue({} as never);

    await companySourceRepository.createCompanySource({
      companyId: "company_1",
      provider: "greenhouse",
      externalId: "stripe",
      displayName: "Stripe Greenhouse board",
      enabled: true,
    });

    expect(prisma.companySource.create).toHaveBeenCalledWith({
      data: {
        companyId: "company_1",
        provider: "greenhouse",
        externalId: "stripe",
        displayName: "Stripe Greenhouse board",
        enabled: true,
      },
    });
  });
});
