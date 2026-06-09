import type {
  AuthErrorResponse,
  AuthMeResponse,
  AuthUserResponse,
  LoginRequest,
  RegisterRequest,
} from "../types/auth.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

const credentials: RequestCredentials = "include";

export class AuthRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthRequestError";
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

async function parseJsonResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new AuthRequestError(fallbackMessage);
  }
}

export async function fetchCurrentUser(): Promise<AuthMeResponse> {
  const url = `${apiBaseUrl}/auth/me`;
  let response: Response;

  try {
    response = await fetch(url, { credentials });
  } catch {
    throw new AuthRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Failed to load current user (${response.status}).`,
    );
    throw new AuthRequestError(message);
  }

  return parseJsonResponse<AuthMeResponse>(
    response,
    "Unexpected response while loading the current user.",
  );
}

export async function login(body: LoginRequest): Promise<AuthUserResponse> {
  const url = `${apiBaseUrl}/auth/login`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(response, `Login failed (${response.status}).`);
    throw new AuthRequestError(message);
  }

  return parseJsonResponse<AuthUserResponse>(response, "Unexpected response while logging in.");
}

export async function register(body: RegisterRequest): Promise<AuthUserResponse> {
  const url = `${apiBaseUrl}/auth/register`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials,
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(response, `Registration failed (${response.status}).`);
    throw new AuthRequestError(message);
  }

  return parseJsonResponse<AuthUserResponse>(
    response,
    "Unexpected response while registering.",
  );
}

export async function logout(): Promise<void> {
  const url = `${apiBaseUrl}/auth/logout`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      credentials,
    });
  } catch {
    throw new AuthRequestError("Could not reach the API. Is the backend running?");
  }

  if (!response.ok) {
    const message = await readErrorMessage(response, `Logout failed (${response.status}).`);
    throw new AuthRequestError(message);
  }
}
