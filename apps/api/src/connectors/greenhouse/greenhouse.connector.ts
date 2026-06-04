import { AtsConnectorError } from "../errors.js";
import type {
  AtsConnector,
  CompanySourceConfig,
  ConnectorFetchResult,
} from "../types.js";
import { mapGreenhouseJobsResponse } from "./greenhouse.mapper.js";
import type { GreenhouseJobsListResponse } from "./greenhouse.types.js";

type FetchFn = typeof fetch;

const GREENHOUSE_JOBS_URL =
  "https://boards-api.greenhouse.io/v1/boards/{externalId}/jobs?content=true";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function readRequiredString(
  record: Record<string, unknown>,
  field: string,
): string {
  const value = record[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Company source config field "${field}" must be a non-empty string`,
      retryable: false,
    });
  }

  return value.trim();
}

function readRequiredBoolean(
  record: Record<string, unknown>,
  field: string,
): boolean {
  const value = record[field];
  if (typeof value !== "boolean") {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Company source config field "${field}" must be a boolean`,
      retryable: false,
    });
  }

  return value;
}

export function validateGreenhouseConfig(config: unknown): CompanySourceConfig {
  if (!isRecord(config)) {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: "Company source config must be an object",
      retryable: false,
    });
  }

  const provider = config.provider;
  if (provider !== "greenhouse") {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Expected provider "greenhouse", received "${String(provider)}"`,
      retryable: false,
    });
  }

  return {
    companySourceId: readRequiredString(config, "companySourceId"),
    companyId: readRequiredString(config, "companyId"),
    provider: "greenhouse",
    externalId: readRequiredString(config, "externalId"),
    enabled: readRequiredBoolean(config, "enabled"),
  };
}

function buildGreenhouseJobsUrl(externalId: string): string {
  return GREENHOUSE_JOBS_URL.replace("{externalId}", encodeURIComponent(externalId));
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503;
}

async function fetchGreenhouseJobsListByExternalId(
  externalId: string,
  fetchFn: FetchFn,
): Promise<GreenhouseJobsListResponse> {
  const url = buildGreenhouseJobsUrl(externalId);

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });
  } catch (error) {
    throw new AtsConnectorError({
      code: "NETWORK_ERROR",
      message: `Failed to fetch Greenhouse jobs for board "${externalId}"`,
      retryable: true,
      cause: error,
    });
  }

  if (!response.ok) {
    throw new AtsConnectorError({
      code: `HTTP_${response.status}`,
      message: `Greenhouse jobs request failed with status ${response.status} for board "${externalId}"`,
      retryable: isRetryableHttpStatus(response.status),
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new AtsConnectorError({
      code: "PARSE_ERROR",
      message: "Greenhouse jobs response was not valid JSON",
      retryable: false,
      cause: error,
    });
  }

  if (!isRecord(payload) || !Array.isArray(payload.jobs)) {
    throw new AtsConnectorError({
      code: "PARSE_ERROR",
      message: 'Greenhouse jobs response must include a "jobs" array',
      retryable: false,
    });
  }

  return payload as GreenhouseJobsListResponse;
}

/** Lightweight board check for source registration; does not map jobs or persist data. */
export async function verifyGreenhouseBoard(
  externalId: string,
  deps?: { fetchFn?: FetchFn },
): Promise<void> {
  const fetchFn = deps?.fetchFn ?? globalThis.fetch.bind(globalThis);
  await fetchGreenhouseJobsListByExternalId(externalId, fetchFn);
}

async function fetchGreenhouseJobsList(
  source: CompanySourceConfig,
  fetchFn: FetchFn,
): Promise<GreenhouseJobsListResponse> {
  return fetchGreenhouseJobsListByExternalId(source.externalId, fetchFn);
}

async function fetchJobsWithFetchFn(
  source: CompanySourceConfig,
  fetchFn: FetchFn,
): Promise<ConnectorFetchResult> {
  if (source.provider !== "greenhouse") {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Greenhouse connector cannot fetch jobs for provider "${source.provider}"`,
      retryable: false,
    });
  }

  const listResponse = await fetchGreenhouseJobsList(source, fetchFn);
  const mapped = mapGreenhouseJobsResponse(listResponse);

  return {
    provider: "greenhouse",
    externalId: source.externalId,
    fetchedAt: new Date(),
    jobs: mapped.jobs,
    rawByExternalJobId: mapped.rawByExternalJobId,
  };
}

export function createGreenhouseConnector(deps?: {
  fetchFn?: FetchFn;
}): AtsConnector {
  const fetchFn = deps?.fetchFn ?? globalThis.fetch.bind(globalThis);

  return {
    provider: "greenhouse",
    validateConfig: validateGreenhouseConfig,
    fetchJobs: (source) => fetchJobsWithFetchFn(source, fetchFn),
  };
}

export const greenhouseConnector = createGreenhouseConnector();
