import type { ApiErrorResponse } from "../types/company-source.js";
import type {
  CreateSourceDiscoveryBatchRunResponse,
  GetSourceDiscoveryBatchRunResponse,
  ListSourceDiscoveryBatchRunsResponse,
  SourceDiscoveryBatchRun,
  SourceDiscoveryBatchRunConflictResponse,
} from "../types/source-discovery-batch.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
const credentials: RequestCredentials = "include";

export class SourceDiscoveryBatchRequestError extends Error {
  readonly status: number;
  readonly activeRun: SourceDiscoveryBatchRun | null;

  constructor(message: string, status: number, activeRun: SourceDiscoveryBatchRun | null = null) {
    super(message);
    this.name = "SourceDiscoveryBatchRequestError";
    this.status = status;
    this.activeRun = activeRun;
  }
}

async function readErrorBody(
  response: Response,
  fallback: string,
): Promise<{ message: string; activeRun: SourceDiscoveryBatchRun | null }> {
  try {
    const body = (await response.json()) as ApiErrorResponse &
      Partial<SourceDiscoveryBatchRunConflictResponse>;
    return {
      message: body.error ?? fallback,
      activeRun: body.activeRun ?? null,
    };
  } catch {
    return { message: fallback, activeRun: null };
  }
}

export type CreateSourceDiscoveryBatchRunInput =
  | { scope?: "all_with_careers_url" }
  | { scope: "selected_companies"; companyIds: string[] };

export async function createSourceDiscoveryBatchRun(
  input?: CreateSourceDiscoveryBatchRunInput,
): Promise<CreateSourceDiscoveryBatchRunResponse> {
  const url = `${apiBaseUrl}/source-discoveries/batch-runs`;
  let response: Response;

  const body =
    input?.scope === "selected_companies"
      ? { scope: "selected_companies", companyIds: input.companyIds }
      : { scope: "all_with_careers_url" };

  try {
    response = await fetch(url, {
      method: "POST",
      credentials,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new SourceDiscoveryBatchRequestError(
      "Could not reach the API. Is the backend running?",
      0,
    );
  }

  if (!response.ok) {
    const fallback = `Failed to start batch source discovery (${response.status}).`;
    const { message, activeRun } = await readErrorBody(response, fallback);
    throw new SourceDiscoveryBatchRequestError(message, response.status, activeRun);
  }

  return (await response.json()) as CreateSourceDiscoveryBatchRunResponse;
}

export async function fetchSourceDiscoveryBatchRun(
  runId: string,
): Promise<GetSourceDiscoveryBatchRunResponse> {
  const url = `${apiBaseUrl}/source-discoveries/batch-runs/${encodeURIComponent(runId)}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new SourceDiscoveryBatchRequestError(
      "Could not reach the API. Is the backend running?",
      0,
    );
  }

  if (!response.ok) {
    const fallback = `Failed to load batch source discovery run (${response.status}).`;
    const { message } = await readErrorBody(response, fallback);
    throw new SourceDiscoveryBatchRequestError(message, response.status);
  }

  return (await response.json()) as GetSourceDiscoveryBatchRunResponse;
}

export async function fetchSourceDiscoveryBatchRuns(
  limit = 10,
): Promise<ListSourceDiscoveryBatchRunsResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  const url = `${apiBaseUrl}/source-discoveries/batch-runs?${params.toString()}`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new SourceDiscoveryBatchRequestError(
      "Could not reach the API. Is the backend running?",
      0,
    );
  }

  if (!response.ok) {
    const fallback = `Failed to load batch source discovery runs (${response.status}).`;
    const { message } = await readErrorBody(response, fallback);
    throw new SourceDiscoveryBatchRequestError(message, response.status);
  }

  return (await response.json()) as ListSourceDiscoveryBatchRunsResponse;
}
