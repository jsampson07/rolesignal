import type { CompaniesResponse } from "../types/search.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export class CompaniesRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompaniesRequestError";
  }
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
