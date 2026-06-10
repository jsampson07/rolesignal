import type { CompanySummary } from "../types/company.types.js";
import type { JobResponse } from "../types/job.types.js";

function toCompanySummary(company: {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
}): CompanySummary {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    websiteUrl: company.websiteUrl,
  };
}

export function toJobResponse(job: {
  id: string;
  companyId: string;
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
  status: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  closedAt: Date | null;
  reopenedAt: Date | null;
  missingRunCount: number;
  externalJobId: string | null;
  companySourceId: string | null;
  createdAt: Date;
  updatedAt: Date;
  company: {
    id: string;
    name: string;
    slug: string;
    websiteUrl: string | null;
  };
}): JobResponse {
  return {
    id: job.id,
    companyId: job.companyId,
    title: job.title,
    description: job.description,
    location: job.location,
    jobUrl: job.jobUrl,
    roleFamily: job.roleFamily,
    seniority: job.seniority,
    employmentType: job.employmentType,
    experienceMinYears: job.experienceMinYears,
    experienceMaxYears: job.experienceMaxYears,
    experienceRequirementText: job.experienceRequirementText,
    experienceConfidence: job.experienceConfidence,
    skills: job.skills,
    status: job.status,
    firstSeenAt: job.firstSeenAt,
    lastSeenAt: job.lastSeenAt,
    closedAt: job.closedAt,
    reopenedAt: job.reopenedAt,
    missingRunCount: job.missingRunCount,
    externalJobId: job.externalJobId,
    companySourceId: job.companySourceId,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    company: toCompanySummary(job.company),
  };
}
