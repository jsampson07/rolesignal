import { prisma } from "../db/prisma.js";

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
  status: "open";
  lastSeenAt: Date;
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
        firstSeenAt: lastSeenAt,
        lastSeenAt,
      },
      update: {
        ...fields,
        status,
        lastSeenAt,
      },
    });
  },
};
