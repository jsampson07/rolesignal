import { Prisma } from "@prisma/client";

import {
  deriveSlugFromName,
  isValidSlug,
  normalizeSlugInput,
} from "../lib/company-slug.js";
import { companyRepository } from "../repositories/company.repository.js";
import type { CompanyResponse, CreateCompanyInput } from "../types/company.types.js";
import { CompanyError } from "./company.errors.js";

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

function resolveWebsiteUrl(websiteUrl: string | null | undefined): string | null {
  if (websiteUrl === undefined || websiteUrl === null) {
    return null;
  }

  const trimmed = websiteUrl.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveSlug(input: CreateCompanyInput): string {
  const slug =
    input.slug !== undefined && input.slug.trim().length > 0
      ? normalizeSlugInput(input.slug)
      : deriveSlugFromName(input.name);

  if (!isValidSlug(slug)) {
    throw new CompanyError(
      "INVALID_INPUT",
      "Company slug must be a non-empty kebab-case value (letters, numbers, and hyphens)",
    );
  }

  return slug;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

export const companyService = {
  async listCompanies(): Promise<CompanyResponse[]> {
    const companies = await companyRepository.findAll();
    return companies.map(toCompanyResponse);
  },

  async createCompany(input: CreateCompanyInput): Promise<CompanyResponse> {
    const name = input.name.trim();
    if (name.length === 0) {
      throw new CompanyError("INVALID_INPUT", "Company name is required");
    }

    const slug = resolveSlug({ ...input, name });
    const websiteUrl = resolveWebsiteUrl(input.websiteUrl);

    const existing = await companyRepository.findBySlug(slug);
    if (existing !== null) {
      throw new CompanyError(
        "DUPLICATE_SLUG",
        `A company with slug "${slug}" already exists`,
      );
    }

    try {
      const created = await companyRepository.create({ name, slug, websiteUrl });
      return toCompanyResponse(created);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new CompanyError(
          "DUPLICATE_SLUG",
          `A company with slug "${slug}" already exists`,
        );
      }

      throw error;
    }
  },
};
