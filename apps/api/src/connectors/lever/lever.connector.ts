import { AtsConnectorError } from "../errors.js";
import type {
  AtsConnector,
  CompanySourceConfig,
  ConnectorFetchResult,
} from "../types.js";
import { mapLeverPostingsResponse } from "./lever.mapper.js";
import type { LeverPostingsListResponse } from "./lever.types.js";

type FetchFn = typeof fetch;

const LEVER_POSTINGS_URL =
  "https://api.lever.co/v0/postings/{externalId}";

const DEFAULT_PAGE_LIMIT = 100;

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

export function validateLeverConfig(config: unknown): CompanySourceConfig {
  if (!isRecord(config)) {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: "Company source config must be an object",
      retryable: false,
    });
  }

  const provider = config.provider;
  if (provider !== "lever") {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Expected provider "lever", received "${String(provider)}"`,
      retryable: false,
    });
  }

  return {
    companySourceId: readRequiredString(config, "companySourceId"),
    companyId: readRequiredString(config, "companyId"),
    provider: "lever",
    externalId: readRequiredString(config, "externalId"),
    enabled: readRequiredBoolean(config, "enabled"),
  };
}

export function buildLeverPostingsUrl(
  externalId: string,
  options?: { skip?: number; limit?: number },
): string {
  const base = LEVER_POSTINGS_URL.replace(
    "{externalId}",
    encodeURIComponent(externalId),
  );
  const params = new URLSearchParams({ mode: "json" });

  if (options?.skip !== undefined) {
    params.set("skip", String(options.skip));
  }

  if (options?.limit !== undefined) {
    params.set("limit", String(options.limit));
  }

  return `${base}?${params.toString()}`;
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503;
}

async function fetchLeverPostingsPage(
  externalId: string,
  pagination: { skip: number; limit: number },
  fetchFn: FetchFn,
): Promise<LeverPostingsListResponse> {
  const url = buildLeverPostingsUrl(externalId, pagination);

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
      message: `Failed to fetch Lever postings for site "${externalId}"`,
      retryable: true,
      cause: error,
    });
  }

  if (!response.ok) {
    throw new AtsConnectorError({
      code: `HTTP_${response.status}`,
      message: `Lever postings request failed with status ${response.status} for site "${externalId}"`,
      retryable: isRetryableHttpStatus(response.status),
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new AtsConnectorError({
      code: "PARSE_ERROR",
      message: "Lever postings response was not valid JSON",
      retryable: false,
      cause: error,
    });
  }

  if (!Array.isArray(payload)) {
    throw new AtsConnectorError({
      code: "PARSE_ERROR",
      message: "Lever postings response must be a JSON array",
      retryable: false,
    });
  }

  return payload as LeverPostingsListResponse;
}

async function fetchAllLeverPostingsByExternalId(
  externalId: string,
  fetchFn: FetchFn,
): Promise<LeverPostingsListResponse> {
  const allPostings: LeverPostingsListResponse = [];
  let skip = 0;

  while (true) {
    const page = await fetchLeverPostingsPage(
      externalId,
      { skip, limit: DEFAULT_PAGE_LIMIT },
      fetchFn,
    );

    allPostings.push(...page);

    if (page.length < DEFAULT_PAGE_LIMIT) {
      break;
    }

    skip += DEFAULT_PAGE_LIMIT;
  }

  return allPostings;
}

/** Lightweight site check for source registration; does not map jobs or persist data. */
export async function verifyLeverSite(
  externalId: string,
  deps?: { fetchFn?: FetchFn },
): Promise<void> {
  const fetchFn = deps?.fetchFn ?? globalThis.fetch.bind(globalThis);
  await fetchLeverPostingsPage(
    externalId,
    { skip: 0, limit: DEFAULT_PAGE_LIMIT },
    fetchFn,
  );
}

async function fetchJobsWithFetchFn(
  source: CompanySourceConfig,
  fetchFn: FetchFn,
): Promise<ConnectorFetchResult> {
  if (source.provider !== "lever") {
    throw new AtsConnectorError({
      code: "INVALID_CONFIG",
      message: `Lever connector cannot fetch jobs for provider "${source.provider}"`,
      retryable: false,
    });
  }

  const postings = await fetchAllLeverPostingsByExternalId(source.externalId, fetchFn);
  const mapped = mapLeverPostingsResponse(postings);

  return {
    provider: "lever",
    externalId: source.externalId,
    fetchedAt: new Date(),
    jobs: mapped.jobs,
    rawByExternalJobId: mapped.rawByExternalJobId,
  };
}

export function createLeverConnector(deps?: { fetchFn?: FetchFn }): AtsConnector {
  const fetchFn = deps?.fetchFn ?? globalThis.fetch.bind(globalThis);

  return {
    provider: "lever",
    validateConfig: validateLeverConfig,
    fetchJobs: (source) => fetchJobsWithFetchFn(source, fetchFn),
  };
}

export const leverConnector = createLeverConnector();
