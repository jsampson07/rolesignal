import { prisma } from "../db/prisma.js";
import type {
  CreateDiscoveredCompanySourceInput,
  UpdateDiscoveredCompanySourceInput,
} from "../types/discovered-company-source.types.js";
import { DISCOVERED_SOURCE_STATUS_PENDING } from "../types/discovered-company-source-status.js";

export const discoveredCompanySourceRepository = {
  createDiscoveredCompanySource(data: CreateDiscoveredCompanySourceInput) {
    return prisma.discoveredCompanySource.create({
      data: {
        companyId: data.companyId ?? null,
        companyName: data.companyName ?? null,
        websiteUrl: data.websiteUrl ?? null,
        careersUrl: data.careersUrl ?? null,
        provider: data.provider,
        externalId: data.externalId,
        sourceUrl: data.sourceUrl,
        confidence: data.confidence,
        evidence: data.evidence ?? undefined,
        status: data.status ?? DISCOVERED_SOURCE_STATUS_PENDING,
      },
    });
  },

  findDiscoveredCompanySourceById(id: string) {
    return prisma.discoveredCompanySource.findUnique({
      where: { id },
    });
  },

  listDiscoveredCompanySourcesByCompanyId(
    companyId: string,
    options?: { status?: string },
  ) {
    return prisma.discoveredCompanySource.findMany({
      where: {
        companyId,
        ...(options?.status !== undefined ? { status: options.status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  },

  listDiscoveredCompanySourcesByStatus(status: string) {
    return prisma.discoveredCompanySource.findMany({
      where: { status },
      orderBy: { createdAt: "desc" },
    });
  },

  findByProviderExternalId(params: {
    provider: string;
    externalId: string;
    status?: string;
  }) {
    return prisma.discoveredCompanySource.findFirst({
      where: {
        provider: params.provider,
        externalId: params.externalId,
        ...(params.status !== undefined ? { status: params.status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  },

  updateDiscoveredCompanySource(id: string, data: UpdateDiscoveredCompanySourceInput) {
    return prisma.discoveredCompanySource.update({
      where: { id },
      data,
    });
  },
};
