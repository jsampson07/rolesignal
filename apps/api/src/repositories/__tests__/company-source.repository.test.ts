import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    companySource: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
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
