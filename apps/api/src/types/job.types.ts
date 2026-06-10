import type { CompanySummary } from "./company.types.js";

export type JobResponse = {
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
  company: CompanySummary;
};
