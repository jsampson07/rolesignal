import { prisma } from "../db/prisma.js";
import {
  JOB_MISSING_RUN_CLOSE_THRESHOLD,
  JOB_STATUS_CLOSED,
  JOB_STATUS_OPEN,
} from "../types/job-status.js";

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
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: string | null;
  skills: string[];
  status: typeof JOB_STATUS_OPEN;
  lastSeenAt: Date;
  reopenedAt?: Date;
};

export type RecordMissingJobsNotInSuccessfulFetchInput = {
  companySourceId: string;
  seenExternalJobIds: string[];
  closedAt: Date;
};

function buildMissingOpenJobsWhere(
  companySourceId: string,
  seenExternalJobIds: string[],
) {
  return {
    companySourceId,
    status: JOB_STATUS_OPEN,
    externalJobId:
      seenExternalJobIds.length > 0
        ? { not: null, notIn: seenExternalJobIds }
        : { not: null },
  };
}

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
      reopenedAt,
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
        missingRunCount: 0,
        firstSeenAt: lastSeenAt,
        lastSeenAt,
      },
      update: {
        ...fields,
        status,
        lastSeenAt,
        closedAt: null,
        missingRunCount: 0,
        ...(reopenedAt !== undefined ? { reopenedAt } : {}),
      },
    });
  },

  async recordMissingJobsNotInSuccessfulFetch(
    input: RecordMissingJobsNotInSuccessfulFetchInput,
  ): Promise<number> {
    const { companySourceId, seenExternalJobIds, closedAt } = input;

    const where = buildMissingOpenJobsWhere(companySourceId, seenExternalJobIds);

    await prisma.job.updateMany({
      where,
      data: {
        missingRunCount: { increment: 1 },
      },
    });

    const result = await prisma.job.updateMany({
      where: {
        ...where,
        missingRunCount: { gte: JOB_MISSING_RUN_CLOSE_THRESHOLD },
      },
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });

    return result.count;
  },
};
