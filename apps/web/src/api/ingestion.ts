import type { ApiErrorResponse } from "../types/company-source.js";
import type {
  BatchEnqueueIngestionResponse,
  EnqueueIngestionResponse,
  IngestionRunDetail,
  IngestionRunsResponse,
  ListIngestionSourcesResponse,
} from "../types/ingestion.js";
import type { SourceHealthOverviewResponse } from "../types/source-health-overview.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
const credentials: RequestCredentials = "include";

export class IngestionRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IngestionRequestError";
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

export async function fetchIngestionRuns(
  companySourceId: string,
  limit = 20,
): Promise<IngestionRunsResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  const url = `${apiBaseUrl}/ingestion/sources/${encodeURIComponent(companySourceId)}/runs?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load ingestion runs (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as IngestionRunsResponse;
}

export async function fetchIngestionRun(ingestionRunId: string): Promise<IngestionRunDetail> {
  const url = `${apiBaseUrl}/ingestion/runs/${encodeURIComponent(ingestionRunId)}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load ingestion run (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as IngestionRunDetail;
}

export async function enqueueIngestion(
  companySourceId: string,
  triggeredBy = "admin-ui",
): Promise<EnqueueIngestionResponse> {
  const url = `${apiBaseUrl}/ingestion/sources/${encodeURIComponent(companySourceId)}/enqueue`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify({ triggeredBy }),
    });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to enqueue ingestion (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as EnqueueIngestionResponse;
}

export async function fetchIngestionSources(
  limit = 500,
): Promise<ListIngestionSourcesResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  const url = `${apiBaseUrl}/ingestion/sources?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load ingestion sources (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as ListIngestionSourcesResponse;
}

export async function batchEnqueueIngestion(
  companySourceIds: string[],
  triggeredBy = "admin-ui",
): Promise<BatchEnqueueIngestionResponse> {
  const url = `${apiBaseUrl}/ingestion/sources/batch-runs`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify({ companySourceIds, triggeredBy }),
    });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to batch enqueue ingestion (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as BatchEnqueueIngestionResponse;
}

export async function fetchSourceHealthOverview(
  recentHours = 168,
): Promise<SourceHealthOverviewResponse> {
  const params = new URLSearchParams({ recentHours: String(recentHours) });
  const url = `${apiBaseUrl}/ingestion/source-health?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new IngestionRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load source health overview (${response.status}).`,
    );
    throw new IngestionRequestError(message);
  }

  return (await response.json()) as SourceHealthOverviewResponse;
}
