import { prisma } from "../db/prisma.js";

const companyInclude = { company: true } as const;

export const companySourceRepository = {
  listEnabledCompanySources() {
    return prisma.companySource.findMany({
      where: { enabled: true },
      include: companyInclude,
      orderBy: [{ company: { name: "asc" } }, { provider: "asc" }, { externalId: "asc" }],
    });
  },

  getCompanySourceById(id: string) {
    return prisma.companySource.findUnique({
      where: { id },
      include: companyInclude,
    });
  },
};
