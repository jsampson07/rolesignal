import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import type { CompanySourceResponse } from "../types/company-source.types.js";
import { CompanySourceManagementError } from "./company-source-management.errors.js";

const DISPLAY_NAME_MAX_LENGTH = 256;

export type UpdateCompanySourceInput = {
  enabled?: boolean;
  displayName?: string | null;
};

function toCompanySourceResponse(source: {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): CompanySourceResponse {
  return {
    id: source.id,
    companyId: source.companyId,
    provider: source.provider,
    externalId: source.externalId,
    displayName: source.displayName,
    enabled: source.enabled,
    lastSuccessfulRunAt: source.lastSuccessfulRunAt,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}

async function assertCompanyExists(companyId: string): Promise<void> {
  const company = await companyRepository.findById(companyId);
  if (company === null) {
    throw new CompanySourceManagementError(
      "COMPANY_NOT_FOUND",
      `Company "${companyId}" was not found`,
    );
  }
}

async function getScopedCompanySource(
  companyId: string,
  sourceId: string,
): Promise<CompanySourceResponse> {
  const source = await companySourceRepository.getCompanySourceByIdAndCompanyId({
    id: sourceId,
    companyId,
  });

  if (source === null) {
    throw new CompanySourceManagementError(
      "COMPANY_SOURCE_NOT_FOUND",
      `Company source "${sourceId}" was not found`,
    );
  }

  return toCompanySourceResponse(source);
}

export function parseUpdateCompanySourceBody(
  body: unknown,
): UpdateCompanySourceInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as { enabled?: unknown; displayName?: unknown };
  const update: UpdateCompanySourceInput = {};
  let hasField = false;

  if ("enabled" in record) {
    if (typeof record.enabled !== "boolean") {
      return null;
    }

    update.enabled = record.enabled;
    hasField = true;
  }

  if ("displayName" in record) {
    const value = record.displayName;
    if (value === null) {
      update.displayName = null;
      hasField = true;
    } else if (typeof value === "string") {
      const trimmed = value.trim();
      update.displayName = trimmed.length > 0 ? trimmed : null;
      hasField = true;
    } else {
      return null;
    }
  }

  if (!hasField) {
    return null;
  }

  if (
    update.displayName !== undefined &&
    update.displayName !== null &&
    update.displayName.length > DISPLAY_NAME_MAX_LENGTH
  ) {
    return null;
  }

  return update;
}

export const companySourceManagementService = {
  async listCompanySources(companyId: string): Promise<CompanySourceResponse[]> {
    await assertCompanyExists(companyId);

    const sources = await companySourceRepository.listCompanySourcesByCompanyId(companyId);
    return sources.map(toCompanySourceResponse);
  },

  async getCompanySource(
    companyId: string,
    sourceId: string,
  ): Promise<CompanySourceResponse> {
    await assertCompanyExists(companyId);
    return getScopedCompanySource(companyId, sourceId);
  },

  async updateCompanySource(
    companyId: string,
    sourceId: string,
    input: UpdateCompanySourceInput,
  ): Promise<CompanySourceResponse> {
    await assertCompanyExists(companyId);
    await getScopedCompanySource(companyId, sourceId);

    const data: { enabled?: boolean; displayName?: string | null } = {};
    if (input.enabled !== undefined) {
      data.enabled = input.enabled;
    }
    if (input.displayName !== undefined) {
      data.displayName = input.displayName;
    }

    const updated = await companySourceRepository.updateCompanySource({
      id: sourceId,
      companyId,
      data,
    });

    return toCompanySourceResponse(updated);
  },
};
