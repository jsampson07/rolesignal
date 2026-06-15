import { Prisma } from "@prisma/client";

import {
  deriveSlugFromName,
  isValidSlug,
  normalizeSlugInput,
} from "../lib/company-slug.js";
import {
  normalizeOptionalUrl,
  resolveOptionalHttpUrl,
} from "../lib/optional-company-url.js";
import { companyRepository } from "../repositories/company.repository.js";
import type {
  BulkImportCompaniesResponse,
  BulkImportCompanyRow,
  BulkImportRowResult,
} from "../types/company-bulk-import.types.js";
import type {
  CompanyResponse,
  CreateCompanyInput,
  UpdateCompanyInput,
} from "../types/company.types.js";
import { CompanyError } from "./company.errors.js";

export type PreparedCompanyCreateData = {
  name: string;
  slug: string;
  websiteUrl: string | null;
  careersUrl: string | null;
};

function toCompanyResponse(company: {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  careersUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}): CompanyResponse {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    websiteUrl: company.websiteUrl,
    careersUrl: company.careersUrl,
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
}

function resolveWebsiteUrl(websiteUrl: string | null | undefined): string | null {
  return normalizeOptionalUrl(websiteUrl);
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

export function prepareCompanyCreateData(input: CreateCompanyInput): PreparedCompanyCreateData {
  const name = input.name.trim();
  if (name.length === 0) {
    throw new CompanyError("INVALID_INPUT", "Company name is required");
  }

  const slug = resolveSlug({ ...input, name });
  const websiteUrl = resolveWebsiteUrl(input.websiteUrl);
  const careersUrl = resolveOptionalHttpUrl(input.careersUrl, "Careers URL", {
    validate: true,
  });

  return { name, slug, websiteUrl, careersUrl };
}

export function prepareCompanyUpdateData(
  existing: {
    name: string;
    websiteUrl: string | null;
    careersUrl: string | null;
  },
  input: UpdateCompanyInput,
): {
  name: string;
  websiteUrl: string | null;
  careersUrl: string | null;
} {
  let name = existing.name;
  let websiteUrl = existing.websiteUrl;
  let careersUrl = existing.careersUrl;

  if (input.name !== undefined) {
    name = input.name.trim();
    if (name.length === 0) {
      throw new CompanyError("INVALID_INPUT", "Company name is required");
    }
  }

  if (input.websiteUrl !== undefined) {
    websiteUrl = resolveWebsiteUrl(input.websiteUrl);
  }

  if (input.careersUrl !== undefined) {
    careersUrl = resolveOptionalHttpUrl(input.careersUrl, "Careers URL", {
      validate: true,
    });
  }

  return { name, websiteUrl, careersUrl };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

function companyErrorMessage(error: unknown): string {
  if (error instanceof CompanyError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}

async function findExistingBySlug(slug: string) {
  return companyRepository.findBySlug(slug);
}

export type CompanyListScope = "searchable" | "all";

export const companyService = {
  async listCompanies(options?: {
    scope?: CompanyListScope;
  }): Promise<CompanyResponse[]> {
    const scope = options?.scope ?? "searchable";
    const companies =
      scope === "all"
        ? await companyRepository.findAll()
        : await companyRepository.findSearchable();
    return companies.map(toCompanyResponse);
  },

  async createCompany(input: CreateCompanyInput): Promise<CompanyResponse> {
    const { name, slug, websiteUrl, careersUrl } = prepareCompanyCreateData(input);

    const existing = await findExistingBySlug(slug);
    if (existing !== null) {
      throw new CompanyError(
        "DUPLICATE_SLUG",
        `A company with slug "${slug}" already exists`,
      );
    }

    try {
      const created = await companyRepository.create({ name, slug, websiteUrl, careersUrl });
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

  async bulkImportCompanies(rows: BulkImportCompanyRow[]): Promise<BulkImportCompaniesResponse> {
    const results: BulkImportRowResult[] = [];

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
      const row = rows[rowIndex];

      try {
        const prepared = prepareCompanyCreateData(row);
        const existing = await findExistingBySlug(prepared.slug);

        if (existing !== null) {
          results.push({
            rowIndex,
            status: "reused",
            company: toCompanyResponse(existing),
            message: `Company already exists with slug "${prepared.slug}"`,
          });
          continue;
        }

        try {
          const created = await companyRepository.create(prepared);
          results.push({
            rowIndex,
            status: "created",
            company: toCompanyResponse(created),
          });
        } catch (error) {
          if (isUniqueConstraintError(error)) {
            const raced = await findExistingBySlug(prepared.slug);
            if (raced !== null) {
              results.push({
                rowIndex,
                status: "reused",
                company: toCompanyResponse(raced),
                message: `Company already exists with slug "${prepared.slug}"`,
              });
              continue;
            }
          }

          throw error;
        }
      } catch (error) {
        results.push({
          rowIndex,
          status: "failed",
          error: companyErrorMessage(error),
          input: row,
        });
      }
    }

    const summary = {
      total: rows.length,
      created: results.filter((result) => result.status === "created").length,
      reused: results.filter((result) => result.status === "reused").length,
      failed: results.filter((result) => result.status === "failed").length,
    };

    return { summary, results };
  },

  async updateCompany(
    companyId: string,
    input: UpdateCompanyInput,
  ): Promise<CompanyResponse> {
    const existing = await companyRepository.findById(companyId);
    if (existing === null) {
      throw new CompanyError(
        "NOT_FOUND",
        `Company "${companyId}" was not found`,
      );
    }

    const data = prepareCompanyUpdateData(existing, input);
    const updated = await companyRepository.update(companyId, data);
    return toCompanyResponse(updated);
  },
};
