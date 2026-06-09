import type {
  ApiErrorResponse,
  CompanySourceResponse,
  CompanySourcesResponse,
  RegisterCompanySourceRequest,
  RegisterCompanySourceResponse,
  UpdateCompanySourceRequest,
} from "../types/company-source.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
const credentials: RequestCredentials = "include";

export class CompanySourcesRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompanySourcesRequestError";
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

export async function fetchCompanySources(companyId: string): Promise<CompanySourcesResponse> {
  const url = `${apiBaseUrl}/companies/${encodeURIComponent(companyId)}/sources`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new CompanySourcesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load company sources (${response.status}).`,
    );
    throw new CompanySourcesRequestError(message);
  }

  return (await response.json()) as CompanySourcesResponse;
}

export async function updateCompanySource(
  companyId: string,
  sourceId: string,
  body: UpdateCompanySourceRequest,
): Promise<CompanySourceResponse> {
  const url = `${apiBaseUrl}/companies/${encodeURIComponent(companyId)}/sources/${encodeURIComponent(sourceId)}`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(body),
    });
  } catch {
    throw new CompanySourcesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to update company source (${response.status}).`,
    );
    throw new CompanySourcesRequestError(message);
  }

  return (await response.json()) as CompanySourceResponse;
}

export async function registerCompanySource(
  companyId: string,
  body: RegisterCompanySourceRequest,
): Promise<RegisterCompanySourceResponse> {
  const url = `${apiBaseUrl}/companies/${encodeURIComponent(companyId)}/sources/register`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(body),
    });
  } catch {
    throw new CompanySourcesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to register company source (${response.status}).`,
    );
    throw new CompanySourcesRequestError(message);
  }

  return (await response.json()) as RegisterCompanySourceResponse;
}
