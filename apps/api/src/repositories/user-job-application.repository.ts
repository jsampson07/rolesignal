import { prisma } from "../db/prisma.js";

export const userJobApplicationRepository = {
  listAppliedJobIds(userId: string) {
    return prisma.userJobApplication
      .findMany({
        where: { userId },
        select: { jobId: true },
      })
      .then((rows) => rows.map((row) => row.jobId));
  },

  upsertApplied(userId: string, jobId: string) {
    return prisma.userJobApplication.upsert({
      where: {
        userId_jobId: { userId, jobId },
      },
      create: {
        userId,
        jobId,
      },
      update: {},
      select: {
        jobId: true,
        appliedAt: true,
      },
    });
  },

  findJobById(jobId: string) {
    return prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true },
    });
  },
};
