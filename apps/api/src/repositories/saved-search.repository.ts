import { prisma } from "../db/prisma.js";

export const savedSearchRepository = {
  findAllByUserId(userId: string) {
    return prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  findAllByUserIdWithLatestRun(userId: string) {
    return prisma.savedSearch.findMany({
      where: { userId },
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
  },

  findByIdForUser(id: string, userId: string) {
    return prisma.savedSearch.findFirst({
      where: { id, userId },
    });
  },

  findByIdForUserWithLatestRun(id: string, userId: string) {
    return prisma.savedSearch.findFirst({
      where: { id, userId },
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
  },

  findByIdForScheduledCheck(id: string) {
    return prisma.savedSearch.findFirst({
      where: { id, userId: { not: null } },
    });
  },

  findAllForScheduledChecks() {
    return prisma.savedSearch.findMany({
      where: { userId: { not: null } },
      orderBy: { createdAt: "asc" },
    });
  },

  create(data: {
    userId: string;
    name: string | null;
    query: string;
    companySlugs: string[];
  }) {
    return prisma.savedSearch.create({
      data: {
        userId: data.userId,
        name: data.name,
        query: data.query,
        companySlugs: data.companySlugs,
      },
    });
  },

  update(
    id: string,
    data: {
      name?: string | null;
      query?: string;
      companySlugs?: string[];
      lastAcknowledgedRunId?: string | null;
      lastViewedNewMatchesRunId?: string | null;
    },
  ) {
    return prisma.savedSearch.update({
      where: { id },
      data,
    });
  },

  setLastAcknowledgedRunId(id: string, runId: string) {
    return prisma.savedSearch.update({
      where: { id },
      data: { lastAcknowledgedRunId: runId },
    });
  },

  setLastViewedNewMatchesRunId(id: string, runId: string) {
    return prisma.savedSearch.update({
      where: { id },
      data: { lastViewedNewMatchesRunId: runId },
    });
  },

  setManualCheckAlertState(id: string, runId: string) {
    return prisma.savedSearch.update({
      where: { id },
      data: {
        lastAcknowledgedRunId: runId,
        lastViewedNewMatchesRunId: runId,
      },
    });
  },

  delete(id: string) {
    return prisma.savedSearch.delete({
      where: { id },
    });
  },
};
