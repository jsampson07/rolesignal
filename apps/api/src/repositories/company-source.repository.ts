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

  findByCompanyProviderExternalId(params: {
    companyId: string;
    provider: string;
    externalId: string;
  }) {
    return prisma.companySource.findUnique({
      where: {
        companyId_provider_externalId: {
          companyId: params.companyId,
          provider: params.provider,
          externalId: params.externalId,
        },
      },
    });
  },

  createCompanySource(data: {
    companyId: string;
    provider: string;
    externalId: string;
    displayName: string | null;
    enabled: boolean;
  }) {
    return prisma.companySource.create({ data });
  },
};
