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

describe("ingestionRunRepository.getLatestRunsByCompanySourceIds", () => {
  beforeEach(() => {
    vi.mocked(prisma.ingestionRun.findMany).mockReset();
  });

  it("returns an empty map when no source ids are provided", async () => {
    const result = await ingestionRunRepository.getLatestRunsByCompanySourceIds([]);

    expect(result.size).toBe(0);
    expect(prisma.ingestionRun.findMany).not.toHaveBeenCalled();
  });

  it("queries latest runs for the provided source ids", async () => {
    vi.mocked(prisma.ingestionRun.findMany).mockResolvedValue([]);

    await ingestionRunRepository.getLatestRunsByCompanySourceIds(["src_a", "src_b"]);

    expect(prisma.ingestionRun.findMany).toHaveBeenCalledWith({
      where: { companySourceId: { in: ["src_a", "src_b"] } },
      orderBy: { startedAt: "desc" },
      select: {
        companySourceId: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        errorMessage: true,
      },
    });
  });
});

describe("ingestionRunRepository.getLatestFailedRunsByCompanySourceIds", () => {
  beforeEach(() => {
    vi.mocked(prisma.ingestionRun.findMany).mockReset();
  });

  it("queries latest failed runs for the provided source ids", async () => {
    vi.mocked(prisma.ingestionRun.findMany).mockResolvedValue([]);

    await ingestionRunRepository.getLatestFailedRunsByCompanySourceIds(["src_a"]);

    expect(prisma.ingestionRun.findMany).toHaveBeenCalledWith({
      where: { companySourceId: { in: ["src_a"] }, status: "failed" },
      orderBy: { startedAt: "desc" },
      select: {
        companySourceId: true,
        status: true,
        startedAt: true,
        finishedAt: true,
        errorMessage: true,
      },
    });
  });
});
