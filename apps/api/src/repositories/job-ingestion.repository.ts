import { prisma } from "../db/prisma.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN } from "../types/job-status.js";

export type UpsertIngestedJobInput = {
  companyId: string;
  companySourceId: string;
  externalJobId: string;
  title: string;
  description: string | null;
  location: string | null;
  jobUrl: string | null;
  roleFamily: string | null;
  seniority: string | null;
  employmentType: string | null;
  status: typeof JOB_STATUS_OPEN;
  lastSeenAt: Date;
};

export type CloseOpenJobsNotInFetchInput = {
  companySourceId: string;
  seenExternalJobIds: string[];
  closedAt: Date;
};

export const jobIngestionRepository = {
  findJobByExternalIdentity(companySourceId: string, externalJobId: string) {
    return prisma.job.findUnique({
      where: {
        companySourceId_externalJobId: {
          companySourceId,
          externalJobId,
        },
      },
    });
  },

  upsertIngestedJob(input: UpsertIngestedJobInput) {
    const {
      companyId,
      companySourceId,
      externalJobId,
      lastSeenAt,
      status,
      ...fields
    } = input;

    return prisma.job.upsert({
      where: {
        companySourceId_externalJobId: {
          companySourceId,
          externalJobId,
        },
      },
      create: {
        companyId,
        companySourceId,
        externalJobId,
        ...fields,
        status,
        closedAt: null,
        firstSeenAt: lastSeenAt,
        lastSeenAt,
      },
      update: {
        ...fields,
        status,
        lastSeenAt,
        closedAt: null,
      },
    });
  },

  async closeOpenJobsNotInFetch(
    input: CloseOpenJobsNotInFetchInput,
  ): Promise<number> {
    const { companySourceId, seenExternalJobIds, closedAt } = input;

    const where = {
      companySourceId,
      status: JOB_STATUS_OPEN,
      externalJobId:
        seenExternalJobIds.length > 0
          ? { notIn: seenExternalJobIds }
          : { not: null },
    };

    const result = await prisma.job.updateMany({
      where,
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });

    return result.count;
  },
};
