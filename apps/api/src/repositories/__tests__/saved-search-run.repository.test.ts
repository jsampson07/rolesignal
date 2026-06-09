import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    savedSearchMatch: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "../../db/prisma.js";
import { savedSearchRunRepository } from "../saved-search-run.repository.js";

describe("savedSearchRunRepository.findPreviouslyMatchedJobIds", () => {
  beforeEach(() => {
    vi.mocked(prisma.savedSearchMatch.findMany).mockReset();
  });

  it("queries distinct job IDs from prior successful runs with matching criteria", async () => {
    vi.mocked(prisma.savedSearchMatch.findMany).mockResolvedValue([
      { jobId: "job_1" },
      { jobId: "job_2" },
    ] as Awaited<ReturnType<typeof prisma.savedSearchMatch.findMany>>);

    const result = await savedSearchRunRepository.findPreviouslyMatchedJobIds("saved_search_1", {
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
    });

    expect(prisma.savedSearchMatch.findMany).toHaveBeenCalledWith({
      where: {
        savedSearchRun: {
          savedSearchId: "saved_search_1",
          status: "success",
          query: "entry level software engineer",
          companySlugs: { equals: ["lumina-software", "harbor-analytics"] },
        },
      },
      select: { jobId: true },
      distinct: ["jobId"],
    });
    expect(result).toEqual(["job_1", "job_2"]);
  });
});

describe("savedSearchRunRepository.createSuccessfulRunWithMatches", () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockReset();
  });

  it("creates a successful run and matches in a transaction", async () => {
    const createdRun = {
      id: "run_1",
      savedSearchId: "saved_search_1",
      query: "entry level software engineer",
      companySlugs: ["lumina-software"],
      status: "success",
      startedAt: new Date("2026-06-08T12:00:00.000Z"),
      finishedAt: new Date("2026-06-08T12:00:01.000Z"),
      matchCount: 2,
      newMatchCount: 1,
      errorMessage: null,
      matches: [
        {
          id: "match_1",
          savedSearchRunId: "run_1",
          jobId: "job_1",
          rank: 1,
          score: 90,
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
        {
          id: "match_2",
          savedSearchRunId: "run_1",
          jobId: "job_2",
          rank: 2,
          score: 80,
          isNewMatch: false,
          matchedSignals: ["software engineer title"],
          penalties: [],
        },
      ],
    };

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) =>
      callback({
        savedSearchRun: {
          create: vi.fn().mockResolvedValue(createdRun),
        },
      } as unknown as Parameters<typeof callback>[0]),
    );

    const result = await savedSearchRunRepository.createSuccessfulRunWithMatches({
      savedSearchId: "saved_search_1",
      criteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software"],
      },
      matches: [
        {
          jobId: "job_1",
          rank: 1,
          score: 90,
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
        {
          jobId: "job_2",
          rank: 2,
          score: 80,
          isNewMatch: false,
          matchedSignals: ["software engineer title"],
          penalties: [],
        },
      ],
    });

    expect(result).toEqual(createdRun);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
