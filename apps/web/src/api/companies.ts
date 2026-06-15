import type {
  ApiErrorResponse,
  CompaniesResponse,
  CreateCompanyRequest,
  CreateCompanyResponse,
  UpdateCompanyRequest,
  UpdateCompanyResponse,
} from "../types/search.js";
import type {
  BulkImportCompaniesRequest,
  BulkImportCompaniesResponse,
} from "../types/company-bulk-import.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export class CompaniesRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompaniesRequestError";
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

export async function fetchCompanies(): Promise<CompaniesResponse> {
  const url = `${apiBaseUrl}/companies`;
  let response: Response;

  try {
    response = await fetch(url);
  } catch {
    throw new CompaniesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    throw new CompaniesRequestError(`Failed to load companies (${response.status}).`);
  }

  return (await response.json()) as CompaniesResponse;
}

export async function fetchAdminCompanies(): Promise<CompaniesResponse> {
  const url = `${apiBaseUrl}/companies?scope=all`;
  let response: Response;

  try {
    response = await fetch(url, { credentials: "include" });
  } catch {
    throw new CompaniesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    throw new CompaniesRequestError(`Failed to load companies (${response.status}).`);
  }

  return (await response.json()) as CompaniesResponse;
}

export async function createCompany(
  body: CreateCompanyRequest,
): Promise<CreateCompanyResponse> {
  const url = `${apiBaseUrl}/companies`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw new CompaniesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to create company (${response.status}).`,
    );
    throw new CompaniesRequestError(message);
  }

  return (await response.json()) as CreateCompanyResponse;
}

export async function updateCompany(
  companyId: string,
  body: UpdateCompanyRequest,
): Promise<UpdateCompanyResponse> {
  const url = `${apiBaseUrl}/companies/${companyId}`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw new CompaniesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to update company (${response.status}).`,
    );
    throw new CompaniesRequestError(message);
  }

  return (await response.json()) as UpdateCompanyResponse;
}

export async function bulkImportCompanies(
  body: BulkImportCompaniesRequest,
): Promise<BulkImportCompaniesResponse> {
  const url = `${apiBaseUrl}/companies/bulk-import`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw new CompaniesRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to bulk import companies (${response.status}).`,
    );
    throw new CompaniesRequestError(message);
  }

  return (await response.json()) as BulkImportCompaniesResponse;
}
