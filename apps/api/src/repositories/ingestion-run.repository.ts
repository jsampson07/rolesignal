import { prisma } from "../db/prisma.js";

export type CreateIngestionRunInput = {
  companySourceId: string;
  triggeredBy: string;
};

export type IngestionRunCounts = {
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
};

export type MarkIngestionRunSucceededInput = {
  id: string;
  finishedAt?: Date;
} & IngestionRunCounts;

export type MarkIngestionRunFailedInput = {
  id: string;
  errorMessage: string;
  finishedAt?: Date;
} & Partial<IngestionRunCounts>;

const ingestionRunDetailInclude = {
  companySource: { include: { company: true } },
  connectorErrors: { orderBy: { createdAt: "asc" as const } },
} as const;

const ingestionRunListInclude = {
  connectorErrors: { orderBy: { createdAt: "asc" as const } },
} as const;

export type ListIngestionRunsByCompanySourceIdInput = {
  companySourceId: string;
  limit: number;
};

export type IngestionRunHealthSnapshot = {
  companySourceId: string;
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  errorMessage: string | null;
};

const ingestionRunHealthSelect = {
  companySourceId: true,
  status: true,
  startedAt: true,
  finishedAt: true,
  errorMessage: true,
} as const;

function toLatestRunMap(
  runs: Array<Omit<IngestionRunHealthSnapshot, "companySourceId"> & { companySourceId: string }>,
): Map<string, IngestionRunHealthSnapshot> {
  const map = new Map<string, IngestionRunHealthSnapshot>();

  for (const run of runs) {
    if (!map.has(run.companySourceId)) {
      map.set(run.companySourceId, run);
    }
  }

  return map;
}

export const ingestionRunRepository = {
  listIngestionRunsByCompanySourceId(input: ListIngestionRunsByCompanySourceIdInput) {
    return prisma.ingestionRun.findMany({
      where: { companySourceId: input.companySourceId },
      orderBy: { startedAt: "desc" },
      take: input.limit,
      include: ingestionRunListInclude,
    });
  },

  getIngestionRunById(id: string) {
    return prisma.ingestionRun.findUnique({
      where: { id },
      include: ingestionRunDetailInclude,
    });
  },

  createIngestionRun(input: CreateIngestionRunInput) {
    return prisma.ingestionRun.create({
      data: {
        companySourceId: input.companySourceId,
        triggeredBy: input.triggeredBy,
        status: "running",
      },
    });
  },

  markIngestionRunSucceeded(input: MarkIngestionRunSucceededInput) {
    const { id, finishedAt = new Date(), ...counts } = input;

    return prisma.ingestionRun.update({
      where: { id },
      data: {
        status: "success",
        finishedAt,
        jobsFetched: counts.jobsFetched,
        jobsCreated: counts.jobsCreated,
        jobsUpdated: counts.jobsUpdated,
        jobsClosed: counts.jobsClosed,
      },
    });
  },

  async getLatestRunsByCompanySourceIds(
    companySourceIds: string[],
  ): Promise<Map<string, IngestionRunHealthSnapshot>> {
    if (companySourceIds.length === 0) {
      return new Map();
    }

    const runs = await prisma.ingestionRun.findMany({
      where: { companySourceId: { in: companySourceIds } },
      orderBy: { startedAt: "desc" },
      select: ingestionRunHealthSelect,
    });

    return toLatestRunMap(runs);
  },

  async getLatestFailedRunsByCompanySourceIds(
    companySourceIds: string[],
  ): Promise<Map<string, IngestionRunHealthSnapshot>> {
    if (companySourceIds.length === 0) {
      return new Map();
    }

    const runs = await prisma.ingestionRun.findMany({
      where: {
        companySourceId: { in: companySourceIds },
        status: "failed",
      },
      orderBy: { startedAt: "desc" },
      select: ingestionRunHealthSelect,
    });

    return toLatestRunMap(runs);
  },

  markIngestionRunFailed(input: MarkIngestionRunFailedInput) {
    const {
      id,
      errorMessage,
      finishedAt = new Date(),
      jobsFetched = 0,
      jobsCreated = 0,
      jobsUpdated = 0,
      jobsClosed = 0,
    } = input;

    return prisma.ingestionRun.update({
      where: { id },
      data: {
        status: "failed",
        finishedAt,
        errorMessage,
        jobsFetched,
        jobsCreated,
        jobsUpdated,
        jobsClosed,
      },
    });
  },
};
