import type { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";
import { JOB_STATUS_OPEN } from "../types/job-status.js";

const openJobInclude = { company: true } satisfies Prisma.JobInclude;
const openJobOrderBy: Prisma.JobOrderByWithRelationInput[] = [
  { company: { name: "asc" } },
  { title: "asc" },
];

const openJobSearchCandidateSelect = {
  id: true,
  companyId: true,
  title: true,
  description: true,
  location: true,
  jobUrl: true,
  roleFamily: true,
  seniority: true,
  employmentType: true,
  experienceMinYears: true,
  experienceMaxYears: true,
  experienceRequirementText: true,
  experienceConfidence: true,
  skills: true,
  status: true,
  firstSeenAt: true,
  lastSeenAt: true,
  closedAt: true,
  reopenedAt: true,
  missingRunCount: true,
  externalJobId: true,
  companySourceId: true,
  createdAt: true,
  updatedAt: true,
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      websiteUrl: true,
    },
  },
} satisfies Prisma.JobSelect;

function buildOpenJobBaseWhere(options?: {
  companySlugs?: string[];
  excludeJobIds?: string[];
}): Prisma.JobWhereInput {
  const companySlugs = options?.companySlugs;
  const excludeJobIds = options?.excludeJobIds;

  return {
    status: JOB_STATUS_OPEN,
    ...(companySlugs && companySlugs.length > 0
      ? { company: { slug: { in: companySlugs } } }
      : {}),
    ...(excludeJobIds && excludeJobIds.length > 0
      ? { id: { notIn: excludeJobIds } }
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

  findOpenWithCompany(options?: { companySlugs?: string[]; excludeJobIds?: string[] }) {
    return prisma.job.findMany({
      where: buildOpenJobBaseWhere(options),
      include: openJobInclude,
      orderBy: openJobOrderBy,
    });
  },

  countOpenJobs(options?: { companySlugs?: string[]; excludeJobIds?: string[] }) {
    return prisma.job.count({
      where: buildOpenJobBaseWhere(options),
    });
  },

  countOpenSearchCandidates(where: Prisma.JobWhereInput) {
    return prisma.job.count({ where });
  },

  findOpenSearchCandidatesForScoring(where: Prisma.JobWhereInput) {
    return prisma.job.findMany({
      where,
      select: openJobSearchCandidateSelect,
    });
  },

  /** @deprecated Use findOpenSearchCandidatesForScoring for the paginated search path. */
  findOpenSearchCandidates(where: Prisma.JobWhereInput) {
    return this.findOpenSearchCandidatesForScoring(where);
  },
};

export type JobWithCompany = Awaited<ReturnType<typeof jobRepository.findOpenWithCompany>>[number];
export type JobSearchCandidateWithCompany = Awaited<
  ReturnType<typeof jobRepository.findOpenSearchCandidatesForScoring>
>[number];
