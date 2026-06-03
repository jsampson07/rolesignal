import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    ingestionRun: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import { ingestionRunRepository } from "../ingestion-run.repository.js";

describe("ingestionRunRepository.listIngestionRunsByCompanySourceId", () => {
  beforeEach(() => {
    vi.mocked(prisma.ingestionRun.findMany).mockReset();
  });

  it("queries recent runs for the company source with connector errors", async () => {
    vi.mocked(prisma.ingestionRun.findMany).mockResolvedValue([]);

    await ingestionRunRepository.listIngestionRunsByCompanySourceId({
      companySourceId: "src_abc",
      limit: 20,
    });

    expect(prisma.ingestionRun.findMany).toHaveBeenCalledWith({
      where: { companySourceId: "src_abc" },
      orderBy: { startedAt: "desc" },
      take: 20,
      include: {
        connectorErrors: { orderBy: { createdAt: "asc" } },
      },
    });
  });
});
