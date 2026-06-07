import { prisma } from "../db/prisma.js";

export const savedSearchRepository = {
  findAll() {
    return prisma.savedSearch.findMany({
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string) {
    return prisma.savedSearch.findUnique({
      where: { id },
    });
  },

  create(data: { name: string | null; query: string; companySlugs: string[] }) {
    return prisma.savedSearch.create({
      data: {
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
