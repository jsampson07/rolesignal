import { normalizeEmail } from "./email.js";

export function parseAdminEmails(raw: string): Set<string> {
  const emails = new Set<string>();

  for (const part of raw.split(",")) {
    const normalized = normalizeEmail(part);
    if (normalized.length > 0) {
      emails.add(normalized);
    }
  }

  return emails;
}

export function getAdminEmailAllowlist(): Set<string> {
  return parseAdminEmails(process.env.ADMIN_EMAILS ?? "");
}

export function isAdminEmail(email: string): boolean {
  return getAdminEmailAllowlist().has(normalizeEmail(email));
}
