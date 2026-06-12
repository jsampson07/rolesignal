import { CompanyError } from "../services/company.errors.js";

export function normalizeOptionalUrl(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateHttpUrl(url: string, fieldLabel: string): void {
  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    throw new CompanyError("INVALID_INPUT", `${fieldLabel} must be a valid http:// or https:// URL`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CompanyError("INVALID_INPUT", `${fieldLabel} must use http:// or https://`);
  }
}

export function resolveOptionalHttpUrl(
  value: string | null | undefined,
  fieldLabel: string,
  options: { validate: boolean },
): string | null {
  const normalized = normalizeOptionalUrl(value);

  if (normalized === null) {
    return null;
  }

  if (options.validate) {
    validateHttpUrl(normalized, fieldLabel);
  }

  return normalized;
}
