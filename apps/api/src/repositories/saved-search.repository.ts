import { prisma } from "../db/prisma.js";

export const savedSearchRepository = {
  findAllByUserId(userId: string) {
    return prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  findByIdForUser(id: string, userId: string) {
    return prisma.savedSearch.findFirst({
      where: { id, userId },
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
    },
  ) {
    return prisma.savedSearch.update({
      where: { id },
      data,
    });
  },

  delete(id: string) {
    return prisma.savedSearch.delete({
      where: { id },
    });
  },
};
