import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    savedSearch: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import { savedSearchRepository } from "../saved-search.repository.js";

describe("savedSearchRepository.findAllByUserIdWithLatestRun", () => {
  beforeEach(() => {
    vi.mocked(prisma.savedSearch.findMany).mockReset();
  });

  it("loads saved searches with their latest run", async () => {
    vi.mocked(prisma.savedSearch.findMany).mockResolvedValue([]);

    await savedSearchRepository.findAllByUserIdWithLatestRun("user_1");

    expect(prisma.savedSearch.findMany).toHaveBeenCalledWith({
      where: { userId: "user_1" },
      orderBy: { createdAt: "desc" },
      include: {
        runs: {
          orderBy: { startedAt: "desc" },
          take: 1,
          select: {
            id: true,
            query: true,
            companySlugs: true,
            status: true,
            startedAt: true,
            finishedAt: true,
            matchCount: true,
            newMatchCount: true,
          },
        },
      },
    });
  });
});

describe("savedSearchRepository.findAllForScheduledChecks", () => {
  beforeEach(() => {
    vi.mocked(prisma.savedSearch.findMany).mockReset();
  });

  it("returns only saved searches with a userId", async () => {
    vi.mocked(prisma.savedSearch.findMany).mockResolvedValue([]);

    await savedSearchRepository.findAllForScheduledChecks();

    expect(prisma.savedSearch.findMany).toHaveBeenCalledWith({
      where: { userId: { not: null } },
      orderBy: { createdAt: "asc" },
    });
  });
});

describe("savedSearchRepository.findByIdForScheduledCheck", () => {
  beforeEach(() => {
    vi.mocked(prisma.savedSearch.findFirst).mockReset();
  });

  it("loads a saved search only when userId is present", async () => {
    vi.mocked(prisma.savedSearch.findFirst).mockResolvedValue(null);

    await savedSearchRepository.findByIdForScheduledCheck("saved_search_1");

    expect(prisma.savedSearch.findFirst).toHaveBeenCalledWith({
      where: { id: "saved_search_1", userId: { not: null } },
    });
  });
});
