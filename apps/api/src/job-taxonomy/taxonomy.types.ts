export const ROLE_FAMILIES = [
  "software_engineering",
  "engineering_management",
  "sales",
  "data",
  "product",
] as const;

export const SENIORITIES = [
  "entry",
  "mid",
  "senior",
  "staff",
  "principal",
  "manager",
  "director",
] as const;

export type RoleFamily = (typeof ROLE_FAMILIES)[number];
export type Seniority = (typeof SENIORITIES)[number];

export type IngestedJobTaxonomyInput = {
  title: string;
  /** Normalized employment type from ingestion (`full_time` | `internship` | null). */
  employmentType?: string | null;
};

export type IngestedJobTaxonomy = {
  roleFamily: RoleFamily | null;
  seniority: Seniority | null;
};
