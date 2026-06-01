import { prisma } from "../db/prisma.js";

export const companyRepository = {
  findAll() {
    return prisma.company.findMany({
      orderBy: { name: "asc" },
    });
  },
};
