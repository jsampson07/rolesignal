import type { AuthErrorResponse } from "../types/auth.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

const credentials: RequestCredentials = "include";

export type MarkJobAppliedResponse = {
  jobId: string;
  appliedAt: string;
};

export class AppliedJobsRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppliedJobsRequestError";
  }
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as AuthErrorResponse;
    if (body.error) {
      return body.error;
    }
  } catch {
    // Keep the default status message when the body is not JSON.
  }

  return fallback;
}

export async function markJobApplied(jobId: string): Promise<MarkJobAppliedResponse> {
  const url = `${apiBaseUrl}/applied-jobs`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify({ jobId }),
    });
  } catch {
    throw new AppliedJobsRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to mark job as applied (${response.status}).`,
    );
    throw new AppliedJobsRequestError(message);
  }

  try {
    return (await response.json()) as MarkJobAppliedResponse;
  } catch {
    throw new AppliedJobsRequestError("Unexpected response while marking job as applied.");
  }
}
