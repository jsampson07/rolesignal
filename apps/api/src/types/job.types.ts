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
  status: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
  company: CompanySummary;
};
