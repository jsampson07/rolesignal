import { jobRepository } from "../repositories/job.repository.js";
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

function toJobResponse(job: {
  id: string;
  companyId: string;
  title: string;
  description: string | null;
  location: string | null;
  jobUrl: string | null;
  roleFamily: string | null;
  seniority: string | null;
  employmentType: string | null;
  status: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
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
    status: job.status,
    firstSeenAt: job.firstSeenAt,
    lastSeenAt: job.lastSeenAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    company: toCompanySummary(job.company),
  };
}

export const jobService = {
  async listJobs(): Promise<JobResponse[]> {
    const jobs = await jobRepository.findAllWithCompany();
    return jobs.map(toJobResponse);
  },
};
