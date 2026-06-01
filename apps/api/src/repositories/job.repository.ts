import { prisma } from "../db/prisma.js";

export const jobRepository = {
  findAllWithCompany() {
    return prisma.job.findMany({
      include: { company: true },
      orderBy: [{ company: { name: "asc" } }, { title: "asc" }],
    });
  },

  findOpenWithCompany(options?: { companySlugs?: string[] }) {
    const companySlugs = options?.companySlugs;

    return prisma.job.findMany({
      where: {
        status: "open",
        ...(companySlugs && companySlugs.length > 0
          ? { company: { slug: { in: companySlugs } } }
          : {}),
      },
      include: { company: true },
      orderBy: [{ company: { name: "asc" } }, { title: "asc" }],
    });
  },
};
