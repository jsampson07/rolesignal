import type { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";
import type { SourceDiscoveryBatchScope } from "../types/source-discovery-batch.types.js";
import type { SourceDiscoveryRunFailureEntry } from "../types/source-discovery-batch.types.js";
import {
  ACTIVE_SOURCE_DISCOVERY_RUN_STATUSES,
  SOURCE_DISCOVERY_RUN_STATUS_COMPLETED,
  SOURCE_DISCOVERY_RUN_STATUS_FAILED,
  SOURCE_DISCOVERY_RUN_STATUS_QUEUED,
  SOURCE_DISCOVERY_RUN_STATUS_RUNNING,
} from "../types/source-discovery-run-status.js";

export type CreateSourceDiscoveryRunInput = {
  scope: SourceDiscoveryBatchScope;
  triggeredBy: string;
  companyIds?: string[] | null;
};

export type SourceDiscoveryRunCounters = {
  companiesConsidered: number;
  companiesScanned: number;
  companiesFailed: number;
  companiesSkipped: number;
  candidatesCreated: number;
  candidatesUpdated: number;
  candidatesSkipped: number;
};

export type UpdateSourceDiscoveryRunProgressInput = SourceDiscoveryRunCounters & {
  failures: SourceDiscoveryRunFailureEntry[];
};

const defaultListLimit = 20;
const maxListLimit = 100;

function normalizeListLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) {
    return defaultListLimit;
  }

  const floored = Math.floor(limit);
  if (floored <= 0) {
    return defaultListLimit;
  }

  return Math.min(floored, maxListLimit);
}

export const sourceDiscoveryRunRepository = {
  createQueuedRun(input: CreateSourceDiscoveryRunInput) {
    return prisma.sourceDiscoveryRun.create({
      data: {
        status: SOURCE_DISCOVERY_RUN_STATUS_QUEUED,
        scope: input.scope,
        triggeredBy: input.triggeredBy,
        companyIds:
          input.companyIds === undefined || input.companyIds === null
            ? undefined
            : (input.companyIds as Prisma.InputJsonValue),
      },
    });
  },

  findById(id: string) {
    return prisma.sourceDiscoveryRun.findUnique({
      where: { id },
    });
  },

  findActiveRun() {
    return prisma.sourceDiscoveryRun.findFirst({
      where: {
        status: { in: ACTIVE_SOURCE_DISCOVERY_RUN_STATUSES },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  listRecent(limit?: number) {
    return prisma.sourceDiscoveryRun.findMany({
      orderBy: { createdAt: "desc" },
      take: normalizeListLimit(limit),
    });
  },

  setQueueJobId(id: string, queueJobId: string) {
    return prisma.sourceDiscoveryRun.update({
      where: { id },
      data: { queueJobId },
    });
  },

  markRunning(id: string, startedAt: Date) {
    return prisma.sourceDiscoveryRun.update({
      where: { id },
      data: {
        status: SOURCE_DISCOVERY_RUN_STATUS_RUNNING,
        startedAt,
      },
    });
  },

  updateProgress(id: string, input: UpdateSourceDiscoveryRunProgressInput) {
    return prisma.sourceDiscoveryRun.update({
      where: { id },
      data: {
        companiesConsidered: input.companiesConsidered,
        companiesScanned: input.companiesScanned,
        companiesFailed: input.companiesFailed,
        companiesSkipped: input.companiesSkipped,
        candidatesCreated: input.candidatesCreated,
        candidatesUpdated: input.candidatesUpdated,
        candidatesSkipped: input.candidatesSkipped,
        failures: input.failures as Prisma.InputJsonValue,
      },
    });
  },

  markCompleted(id: string, input: UpdateSourceDiscoveryRunProgressInput, finishedAt: Date) {
    return prisma.sourceDiscoveryRun.update({
      where: { id },
      data: {
        status: SOURCE_DISCOVERY_RUN_STATUS_COMPLETED,
        finishedAt,
        companiesConsidered: input.companiesConsidered,
        companiesScanned: input.companiesScanned,
        companiesFailed: input.companiesFailed,
        companiesSkipped: input.companiesSkipped,
        candidatesCreated: input.candidatesCreated,
        candidatesUpdated: input.candidatesUpdated,
        candidatesSkipped: input.candidatesSkipped,
        failures: input.failures as Prisma.InputJsonValue,
      },
    });
  },

  markFailed(id: string, errorMessage: string, finishedAt: Date) {
    return prisma.sourceDiscoveryRun.update({
      where: { id },
      data: {
        status: SOURCE_DISCOVERY_RUN_STATUS_FAILED,
        finishedAt,
        errorMessage,
      },
    });
  },
};
