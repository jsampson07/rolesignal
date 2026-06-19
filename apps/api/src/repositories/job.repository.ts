import type { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";
import { JOB_STATUS_OPEN } from "../types/job-status.js";

const openJobInclude = { company: true } satisfies Prisma.JobInclude;
const openJobOrderBy: Prisma.JobOrderByWithRelationInput[] = [
  { company: { name: "asc" } },
  { title: "asc" },
];

function buildOpenJobBaseWhere(options?: { companySlugs?: string[] }): Prisma.JobWhereInput {
  const companySlugs = options?.companySlugs;

  return {
    status: JOB_STATUS_OPEN,
    ...(companySlugs && companySlugs.length > 0
      ? { company: { slug: { in: companySlugs } } }
      : {}),
  };
}

export const jobRepository = {
  findAllWithCompany() {
    return prisma.job.findMany({
      include: openJobInclude,
      orderBy: openJobOrderBy,
    });
  },

  findOpenWithCompany(options?: { companySlugs?: string[] }) {
    return prisma.job.findMany({
      where: buildOpenJobBaseWhere(options),
      include: openJobInclude,
      orderBy: openJobOrderBy,
    });
  },

  countOpenJobs(options?: { companySlugs?: string[] }) {
    return prisma.job.count({
      where: buildOpenJobBaseWhere(options),
    });
  },

  countOpenSearchCandidates(where: Prisma.JobWhereInput) {
    return prisma.job.count({ where });
  },

  findOpenSearchCandidates(where: Prisma.JobWhereInput) {
    return prisma.job.findMany({
      where,
      include: openJobInclude,
      orderBy: openJobOrderBy,
    });
  },
};

export type JobWithCompany = Awaited<ReturnType<typeof jobRepository.findOpenWithCompany>>[number];
