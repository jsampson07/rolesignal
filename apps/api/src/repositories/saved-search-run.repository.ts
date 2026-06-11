import { prisma } from "../db/prisma.js";

export type SavedSearchRunCriteria = {
  query: string;
  companySlugs: string[];
};

export type CreateSavedSearchMatchInput = {
  jobId: string;
  rank: number;
  score: number;
  isNewMatch: boolean;
  matchedSignals: string[];
  penalties: string[];
};

export type CreateSuccessfulSavedSearchRunInput = {
  savedSearchId: string;
  criteria: SavedSearchRunCriteria;
  matches: CreateSavedSearchMatchInput[];
};

export const savedSearchRunRepository = {
  findPreviouslyMatchedJobIds(
    savedSearchId: string,
    criteria: SavedSearchRunCriteria,
  ): Promise<string[]> {
    return prisma.savedSearchMatch
      .findMany({
        where: {
          savedSearchRun: {
            savedSearchId,
            status: "success",
            query: criteria.query,
            companySlugs: { equals: criteria.companySlugs },
          },
        },
        select: { jobId: true },
        distinct: ["jobId"],
      })
      .then((matches) => matches.map((match) => match.jobId));
  },

  createSuccessfulRunWithMatches(input: CreateSuccessfulSavedSearchRunInput) {
    const finishedAt = new Date();
    const newMatchCount = input.matches.filter((match) => match.isNewMatch).length;

    return prisma.$transaction(async (tx) => {
      const run = await tx.savedSearchRun.create({
        data: {
          savedSearchId: input.savedSearchId,
          query: input.criteria.query,
          companySlugs: input.criteria.companySlugs,
          status: "success",
          finishedAt,
          matchCount: input.matches.length,
          newMatchCount,
          matches: {
            create: input.matches.map((match) => ({
              jobId: match.jobId,
              rank: match.rank,
              score: match.score,
              isNewMatch: match.isNewMatch,
              matchedSignals: match.matchedSignals,
              penalties: match.penalties,
            })),
          },
        },
        include: {
          matches: {
            orderBy: { rank: "asc" },
          },
        },
      });

      return run;
    });
  },

  findBySavedSearchId(savedSearchId: string) {
    return prisma.savedSearchRun.findMany({
      where: { savedSearchId },
      orderBy: { startedAt: "desc" },
    });
  },

  findLatestBySavedSearchId(savedSearchId: string) {
    return prisma.savedSearchRun.findFirst({
      where: { savedSearchId },
      orderBy: { startedAt: "desc" },
      select: {
        startedAt: true,
        finishedAt: true,
      },
    });
  },

  findByIdWithMatches(runId: string) {
    return prisma.savedSearchRun.findUnique({
      where: { id: runId },
      include: {
        matches: {
          orderBy: { rank: "asc" },
        },
      },
    });
  },
};
