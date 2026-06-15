import { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";
import type {
  CreateDiscoveredCompanySourceInput,
  UpdateDiscoveredCompanySourceInput,
} from "../types/discovered-company-source.types.js";
import {
  DISCOVERED_SOURCE_STATUS_FAILED,
  DISCOVERED_SOURCE_STATUS_PENDING,
} from "../types/discovered-company-source-status.js";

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

  findDiscoveredCompanySourceByIdAndCompanyId(params: {
    id: string;
    companyId: string;
  }) {
    return prisma.discoveredCompanySource.findFirst({
      where: {
        id: params.id,
        companyId: params.companyId,
      },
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

  listActionableDiscoveredCompanySources(options?: { limit?: number }) {
    return prisma.discoveredCompanySource.findMany({
      where: {
        status: {
          in: [DISCOVERED_SOURCE_STATUS_PENDING, DISCOVERED_SOURCE_STATUS_FAILED],
        },
        companyId: { not: null },
      },
      orderBy: { createdAt: "desc" },
      ...(options?.limit !== undefined ? { take: options.limit } : {}),
    });
  },

  findDiscoveredCompanySourcesByIds(ids: string[]) {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }

    return prisma.discoveredCompanySource.findMany({
      where: { id: { in: ids } },
    });
  },

  findByCompanyProviderExternalId(params: {
    companyId: string;
    provider: string;
    externalId: string;
  }) {
    return prisma.discoveredCompanySource.findFirst({
      where: {
        companyId: params.companyId,
        provider: params.provider,
        externalId: params.externalId,
      },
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
    const updateData: {
      status?: string;
      errorMessage?: string | null;
      convertedCompanySourceId?: string | null;
      confidence?: number;
      evidence?: unknown;
      sourceUrl?: string;
      careersUrl?: string | null;
    } = {};

    if (data.status !== undefined) {
      updateData.status = data.status;
    }
    if (data.errorMessage !== undefined) {
      updateData.errorMessage = data.errorMessage;
    }
    if (data.convertedCompanySourceId !== undefined) {
      updateData.convertedCompanySourceId = data.convertedCompanySourceId;
    }
    if (data.confidence !== undefined) {
      updateData.confidence = data.confidence;
    }
    if (data.evidence !== undefined) {
      updateData.evidence = data.evidence;
    }
    if (data.sourceUrl !== undefined) {
      updateData.sourceUrl = data.sourceUrl;
    }
    if (data.careersUrl !== undefined) {
      updateData.careersUrl = data.careersUrl;
    }

    return prisma.discoveredCompanySource.update({
      where: { id },
      data: updateData as Prisma.DiscoveredCompanySourceUncheckedUpdateInput,
    });
  },
};
