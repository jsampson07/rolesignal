import { prisma } from "../db/prisma.js";
import type { JobTaxonomyFields } from "../job-taxonomy/job-taxonomy-fields.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN, type JobStatus } from "../types/job-status.js";

export type JobTaxonomyBackfillStatusFilter = JobStatus | "all";

export type JobTaxonomyBackfillRecord = {
  id: string;
  title: string;
  description: string | null;
  skills: string[];
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: string | null;
};

export type FindJobsForTaxonomyBackfillInput = {
  cursor?: string;
  take: number;
  status: JobTaxonomyBackfillStatusFilter;
  companySlug?: string;
  incompleteOnly: boolean;
};

const jobTaxonomyBackfillSelect = {
  id: true,
  title: true,
  description: true,
  skills: true,
  experienceMinYears: true,
  experienceMaxYears: true,
  experienceRequirementText: true,
  experienceConfidence: true,
} as const;

function buildStatusWhere(status: JobTaxonomyBackfillStatusFilter) {
  if (status === JOB_STATUS_OPEN) {
    return { status: JOB_STATUS_OPEN };
  }

  if (status === JOB_STATUS_CLOSED) {
    return { status: JOB_STATUS_CLOSED };
  }

  return {};
}

function buildIncompleteWhere(incompleteOnly: boolean) {
  if (!incompleteOnly) {
    return {};
  }

  return {
    OR: [
      { skills: { isEmpty: true } },
      {
        AND: [
          { experienceMinYears: null },
          { experienceMaxYears: null },
          { experienceRequirementText: null },
          { experienceConfidence: null },
        ],
      },
    ],
  };
}

function buildCompanySlugWhere(companySlug?: string) {
  if (companySlug === undefined) {
    return {};
  }

  return {
    company: {
      slug: companySlug,
    },
  };
}

export const jobTaxonomyBackfillRepository = {
  findJobsBatch(
    input: FindJobsForTaxonomyBackfillInput,
  ): Promise<JobTaxonomyBackfillRecord[]> {
    const { cursor, take, status, companySlug, incompleteOnly } = input;

    return prisma.job.findMany({
      where: {
        ...buildStatusWhere(status),
        ...buildCompanySlugWhere(companySlug),
        ...buildIncompleteWhere(incompleteOnly),
      },
      select: jobTaxonomyBackfillSelect,
      orderBy: { id: "asc" },
      take,
      ...(cursor !== undefined
        ? {
            skip: 1,
            cursor: { id: cursor },
          }
        : {}),
    });
  },

  updateJobTaxonomyFields(jobId: string, fields: JobTaxonomyFields) {
    return prisma.job.update({
      where: { id: jobId },
      data: {
        skills: fields.skills,
        experienceMinYears: fields.experienceMinYears,
        experienceMaxYears: fields.experienceMaxYears,
        experienceRequirementText: fields.experienceRequirementText,
        experienceConfidence: fields.experienceConfidence,
      },
    });
  },
};

export const jobTaxonomyBackfillRepositoryInternals = {
  buildStatusWhere,
  buildIncompleteWhere,
  JOB_STATUS_OPEN,
  JOB_STATUS_CLOSED,
};
