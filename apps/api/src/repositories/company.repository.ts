import { prisma } from "../db/prisma.js";

export const companyRepository = {
  findAll() {
    return prisma.company.findMany({
      orderBy: { name: "asc" },
    });
  },

  findById(id: string) {
    return prisma.company.findUnique({
      where: { id },
    });
  },
};
