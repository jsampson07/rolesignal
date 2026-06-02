import { prisma } from "../db/prisma.js";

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
};
