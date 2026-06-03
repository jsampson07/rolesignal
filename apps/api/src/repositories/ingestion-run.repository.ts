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
