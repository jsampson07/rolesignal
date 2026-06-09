import type { ApiErrorResponse } from "../types/company-source.js";
import type {
  EnqueueIngestionResponse,
  IngestionRunDetail,
  IngestionRunsResponse,
} from "../types/ingestion.js";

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
