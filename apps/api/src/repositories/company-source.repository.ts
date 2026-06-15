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

  listAllCompanySources() {
    return prisma.companySource.findMany({
      include: companyInclude,
      orderBy: [{ company: { name: "asc" } }, { provider: "asc" }, { externalId: "asc" }],
    });
  },

  findCompanySourcesByIds(ids: string[]) {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }

    return prisma.companySource.findMany({
      where: { id: { in: ids } },
      include: companyInclude,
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

  listCompanySourcesByCompanyId(companyId: string) {
    return prisma.companySource.findMany({
      where: { companyId },
      orderBy: [{ provider: "asc" }, { externalId: "asc" }],
    });
  },

  getCompanySourceByIdAndCompanyId(params: { id: string; companyId: string }) {
    return prisma.companySource.findFirst({
      where: {
        id: params.id,
        companyId: params.companyId,
      },
    });
  },

  updateCompanySource(params: {
    id: string;
    companyId: string;
    data: {
      enabled?: boolean;
      displayName?: string | null;
    };
  }) {
    return prisma.companySource.update({
      where: { id: params.id },
      data: params.data,
    });
  },

  updateLastSuccessfulRunAt(params: { id: string; at: Date }) {
    return prisma.companySource.update({
      where: { id: params.id },
      data: { lastSuccessfulRunAt: params.at },
    });
  },
};
