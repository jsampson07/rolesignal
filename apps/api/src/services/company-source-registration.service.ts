import { AtsConnectorError } from "../connectors/errors.js";
import { verifyGreenhouseBoard } from "../connectors/greenhouse/greenhouse.connector.js";
import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { parseGreenhouseSourceInput } from "../source-discovery/greenhouse-source-input.js";
import { InvalidGreenhouseSourceInputError } from "../source-discovery/greenhouse-source-input.errors.js";
import {
  CompanySourceRegistrationError,
  GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
} from "./company-source-registration.errors.js";

export type RegisterCompanySourceInput = {
  companyId: string;
  input: string;
};

export type RegisterCompanySourceOutcome = "created" | "reused";

export type RegisterCompanySourceResult = {
  id: string;
  companyId: string;
  provider: "greenhouse";
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  outcome: RegisterCompanySourceOutcome;
};

function toRegistrationResult(
  source: {
    id: string;
    companyId: string;
    provider: string;
    externalId: string;
    displayName: string | null;
    enabled: boolean;
  },
  outcome: RegisterCompanySourceOutcome,
): RegisterCompanySourceResult {
  return {
    id: source.id,
    companyId: source.companyId,
    provider: "greenhouse",
    externalId: source.externalId,
    displayName: source.displayName,
    enabled: source.enabled,
    outcome,
  };
}

function defaultDisplayName(companyName: string): string {
  return `${companyName} Greenhouse board`;
}

export const companySourceRegistrationService = {
  async registerGreenhouseSource(
    params: RegisterCompanySourceInput,
  ): Promise<RegisterCompanySourceResult> {
    const company = await companyRepository.findById(params.companyId);
    if (company === null) {
      throw new CompanySourceRegistrationError(
        "COMPANY_NOT_FOUND",
        `Company "${params.companyId}" was not found`,
      );
    }

    let parsed;
    try {
      parsed = parseGreenhouseSourceInput(params.input);
    } catch (error) {
      if (error instanceof InvalidGreenhouseSourceInputError) {
        throw new CompanySourceRegistrationError(
          error.reason === "unsupported"
            ? "UNSUPPORTED_PROVIDER"
            : "INVALID_SOURCE_INPUT",
          error.message,
        );
      }

      throw error;
    }

    const existing = await companySourceRepository.findByCompanyProviderExternalId({
      companyId: company.id,
      provider: parsed.provider,
      externalId: parsed.externalId,
    });

    if (existing !== null) {
      return toRegistrationResult(existing, "reused");
    }

    try {
      await verifyGreenhouseBoard(parsed.externalId);
    } catch (error) {
      if (error instanceof AtsConnectorError) {
        throw new CompanySourceRegistrationError(
          "SOURCE_VERIFICATION_FAILED",
          GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
        );
      }

      throw error;
    }

    const created = await companySourceRepository.createCompanySource({
      companyId: company.id,
      provider: parsed.provider,
      externalId: parsed.externalId,
      displayName: defaultDisplayName(company.name),
      enabled: true,
    });

    return toRegistrationResult(created, "created");
  },
};
