import { companyRepository } from "../repositories/company.repository.js";
import type { CompanyResponse } from "../types/company.types.js";

function toCompanyResponse(company: {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}): CompanyResponse {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    websiteUrl: company.websiteUrl,
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
}

export const companyService = {
  async listCompanies(): Promise<CompanyResponse[]> {
    const companies = await companyRepository.findAll();
    return companies.map(toCompanyResponse);
  },
};
