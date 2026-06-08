import type { AtsProvider } from "../connectors/types.js";
import { AtsConnectorError } from "../connectors/errors.js";
import { verifyAshbyJobBoard } from "../connectors/ashby/ashby.connector.js";
import { verifyGreenhouseBoard } from "../connectors/greenhouse/greenhouse.connector.js";
import { verifyLeverSite } from "../connectors/lever/lever.connector.js";
import { companyRepository } from "../repositories/company.repository.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { parseGreenhouseSourceInput } from "../source-discovery/greenhouse-source-input.js";
import { InvalidGreenhouseSourceInputError } from "../source-discovery/greenhouse-source-input.errors.js";
import { parseAshbySourceInput } from "../source-discovery/ashby-source-input.js";
import { InvalidAshbySourceInputError } from "../source-discovery/ashby-source-input.errors.js";
import { parseLeverSourceInput } from "../source-discovery/lever-source-input.js";
import { InvalidLeverSourceInputError } from "../source-discovery/lever-source-input.errors.js";
import {
  CompanySourceRegistrationError,
  ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE,
  GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
  LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE,
} from "./company-source-registration.errors.js";

export type RegisterCompanySourceInput = {
  companyId: string;
  input: string;
  provider?: AtsProvider;
};

export type RegisterCompanySourceOutcome = "created" | "reused";

export type RegisterCompanySourceResult = {
  id: string;
  companyId: string;
  provider: AtsProvider;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  outcome: RegisterCompanySourceOutcome;
};

type ParsedSourceInput = {
  provider: AtsProvider;
  externalId: string;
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
    provider: source.provider as AtsProvider,
    externalId: source.externalId,
    displayName: source.displayName,
    enabled: source.enabled,
    outcome,
  };
}

function defaultDisplayName(companyName: string, provider: AtsProvider): string {
  if (provider === "lever") {
    return `${companyName} Lever site`;
  }

  if (provider === "ashby") {
    return `${companyName} Ashby job board`;
  }

  return `${companyName} Greenhouse board`;
}

function parseSourceInput(input: string, provider: AtsProvider): ParsedSourceInput {
  if (provider === "lever") {
    try {
      return parseLeverSourceInput(input);
    } catch (error) {
      if (error instanceof InvalidLeverSourceInputError) {
        throw new CompanySourceRegistrationError(
          "INVALID_SOURCE_INPUT",
          error.message,
        );
      }

      throw error;
    }
  }

  if (provider === "ashby") {
    try {
      return parseAshbySourceInput(input);
    } catch (error) {
      if (error instanceof InvalidAshbySourceInputError) {
        throw new CompanySourceRegistrationError(
          "INVALID_SOURCE_INPUT",
          error.message,
        );
      }

      throw error;
    }
  }

  try {
    return parseGreenhouseSourceInput(input);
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
}

async function verifySource(provider: AtsProvider, externalId: string): Promise<void> {
  if (provider === "lever") {
    await verifyLeverSite(externalId);
    return;
  }

  if (provider === "ashby") {
    await verifyAshbyJobBoard(externalId);
    return;
  }

  await verifyGreenhouseBoard(externalId);
}

function verificationErrorMessage(provider: AtsProvider): string {
  if (provider === "lever") {
    return LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE;
  }

  if (provider === "ashby") {
    return ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE;
  }

  return GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE;
}

export const companySourceRegistrationService = {
  async registerCompanySource(
    params: RegisterCompanySourceInput,
  ): Promise<RegisterCompanySourceResult> {
    const provider = params.provider ?? "greenhouse";

    const company = await companyRepository.findById(params.companyId);
    if (company === null) {
      throw new CompanySourceRegistrationError(
        "COMPANY_NOT_FOUND",
        `Company "${params.companyId}" was not found`,
      );
    }

    const parsed = parseSourceInput(params.input, provider);

    const existing = await companySourceRepository.findByCompanyProviderExternalId({
      companyId: company.id,
      provider: parsed.provider,
      externalId: parsed.externalId,
    });

    if (existing !== null) {
      return toRegistrationResult(existing, "reused");
    }

    try {
      await verifySource(parsed.provider, parsed.externalId);
    } catch (error) {
      if (error instanceof AtsConnectorError) {
        throw new CompanySourceRegistrationError(
          "SOURCE_VERIFICATION_FAILED",
          verificationErrorMessage(parsed.provider),
        );
      }

      throw error;
    }

    const created = await companySourceRepository.createCompanySource({
      companyId: company.id,
      provider: parsed.provider,
      externalId: parsed.externalId,
      displayName: defaultDisplayName(company.name, parsed.provider),
      enabled: true,
    });

    return toRegistrationResult(created, "created");
  },

  async registerGreenhouseSource(
    params: Omit<RegisterCompanySourceInput, "provider">,
  ): Promise<RegisterCompanySourceResult> {
    return this.registerCompanySource({ ...params, provider: "greenhouse" });
  },
};
