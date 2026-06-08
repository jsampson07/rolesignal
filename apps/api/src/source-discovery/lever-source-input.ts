import { InvalidLeverSourceInputError } from "./lever-source-input.errors.js";

export type ParsedLeverSourceInput = {
  provider: "lever";
  externalId: string;
};

const SITE_SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;

const LEVER_JOBS_HOST = "jobs.lever.co";

function normalizeSiteSlug(slug: string): string {
  const trimmed = slug.trim();
  if (!SITE_SLUG_PATTERN.test(trimmed)) {
    throw new InvalidLeverSourceInputError(
      "Lever site slug must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
    );
  }

  return trimmed;
}

function extractSiteSlugFromPathname(pathname: string): string {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new InvalidLeverSourceInputError(
      "Lever careers URL must include a site slug",
    );
  }

  return normalizeSiteSlug(segments[0]);
}

function parseLeverUrl(input: string): ParsedLeverSourceInput {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new InvalidLeverSourceInputError("Source input URL is not valid");
  }

  const host = url.hostname.toLowerCase();

  if (host.includes("greenhouse.io")) {
    throw new InvalidLeverSourceInputError(
      "Source input must be a Lever site slug or a jobs.lever.co URL",
    );
  }

  if (host === LEVER_JOBS_HOST) {
    return {
      provider: "lever",
      externalId: extractSiteSlugFromPathname(url.pathname),
    };
  }

  throw new InvalidLeverSourceInputError(
    "Source input must be a Lever site slug or a jobs.lever.co URL",
  );
}

function toUrlCandidate(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.includes("jobs.lever.co")) {
    return `https://${trimmed.replace(/^\/+/, "")}`;
  }

  return null;
}

export function parseLeverSourceInput(input: string): ParsedLeverSourceInput {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new InvalidLeverSourceInputError("Source input must not be empty");
  }

  const urlCandidate = toUrlCandidate(trimmed);
  if (urlCandidate !== null) {
    return parseLeverUrl(urlCandidate);
  }

  if (trimmed.includes("://") || trimmed.includes("/")) {
    throw new InvalidLeverSourceInputError(
      "Source input URL is not a recognized Lever careers URL",
    );
  }

  return {
    provider: "lever",
    externalId: normalizeSiteSlug(trimmed),
  };
}
