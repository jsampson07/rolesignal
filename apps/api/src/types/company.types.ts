export type CompanyResponse = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  careersUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CompanySummary = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
};

export type CreateCompanyInput = {
  name: string;
  slug?: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};

export type UpdateCompanyInput = {
  name?: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};
