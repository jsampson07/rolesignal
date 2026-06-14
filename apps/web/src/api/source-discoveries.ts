import type { ApiErrorResponse } from "../types/company-source.js";
import type {
  ConvertSourceDiscoveryResponse,
  ListSourceDiscoveriesResponse,
  RejectSourceDiscoveryResponse,
  RunSourceDiscoveryResponse,
} from "../types/source-discovery.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
const credentials: RequestCredentials = "include";

export class SourceDiscoveriesRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceDiscoveriesRequestError";
  }
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorResponse;
    if (body.error) {
      return body.error;
    }
  } catch {
    // Keep the default status message when the body is not JSON.
  }

  return fallback;
}

function companySourceDiscoveriesUrl(companyId: string): string {
  return `${apiBaseUrl}/companies/${encodeURIComponent(companyId)}/source-discoveries`;
}

export async function fetchSourceDiscoveries(
  companyId: string,
): Promise<ListSourceDiscoveriesResponse> {
  const url = companySourceDiscoveriesUrl(companyId);
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new SourceDiscoveriesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load source discoveries (${response.status}).`,
    );
    throw new SourceDiscoveriesRequestError(message);
  }

  return (await response.json()) as ListSourceDiscoveriesResponse;
}

export async function runSourceDiscovery(companyId: string): Promise<RunSourceDiscoveryResponse> {
  const url = `${companySourceDiscoveriesUrl(companyId)}/run`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      credentials,
    });
  } catch {
    throw new SourceDiscoveriesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to run source discovery (${response.status}).`,
    );
    throw new SourceDiscoveriesRequestError(message);
  }

  return (await response.json()) as RunSourceDiscoveryResponse;
}

export async function rejectSourceDiscovery(
  companyId: string,
  discoveryId: string,
): Promise<RejectSourceDiscoveryResponse> {
  const url = `${companySourceDiscoveriesUrl(companyId)}/${encodeURIComponent(discoveryId)}/reject`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      credentials,
    });
  } catch {
    throw new SourceDiscoveriesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to reject source discovery (${response.status}).`,
    );
    throw new SourceDiscoveriesRequestError(message);
  }

  return (await response.json()) as RejectSourceDiscoveryResponse;
}

export async function convertSourceDiscovery(
  companyId: string,
  discoveryId: string,
): Promise<ConvertSourceDiscoveryResponse> {
  const url = `${companySourceDiscoveriesUrl(companyId)}/${encodeURIComponent(discoveryId)}/convert`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      credentials,
    });
  } catch {
    throw new SourceDiscoveriesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to convert source discovery (${response.status}).`,
    );
    throw new SourceDiscoveriesRequestError(message);
  }

  return (await response.json()) as ConvertSourceDiscoveryResponse;
}
