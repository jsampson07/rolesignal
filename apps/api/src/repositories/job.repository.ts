import { prisma } from "../db/prisma.js";

export const jobRepository = {
  findAllWithCompany() {
    return prisma.job.findMany({
      include: { company: true },
      orderBy: [{ company: { name: "asc" } }, { title: "asc" }],
    });
  },

  findOpenWithCompany() {
    return prisma.job.findMany({
      where: { status: "open" },
      include: { company: true },
      orderBy: [{ company: { name: "asc" } }, { title: "asc" }],
    });
  },
};
