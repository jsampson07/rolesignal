import { InvalidAshbySourceInputError } from "./ashby-source-input.errors.js";

export type ParsedAshbySourceInput = {
  provider: "ashby";
  externalId: string;
};

const BOARD_SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;

const ASHBY_JOBS_HOST = "jobs.ashbyhq.com";

function normalizeBoardSlug(slug: string): string {
  const trimmed = slug.trim();
  if (!BOARD_SLUG_PATTERN.test(trimmed)) {
    throw new InvalidAshbySourceInputError(
      "Ashby job board slug must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
    );
  }

  return trimmed;
}

function extractBoardSlugFromPathname(pathname: string): string {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new InvalidAshbySourceInputError(
      "Ashby careers URL must include a job board slug",
    );
  }

  return normalizeBoardSlug(segments[0]);
}

function parseAshbyUrl(input: string): ParsedAshbySourceInput {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new InvalidAshbySourceInputError("Source input URL is not valid");
  }

  const host = url.hostname.toLowerCase();

  if (host.includes("greenhouse.io")) {
    throw new InvalidAshbySourceInputError(
      "Source input must be an Ashby job board slug or a jobs.ashbyhq.com URL",
    );
  }

  if (host.includes("lever.co")) {
    throw new InvalidAshbySourceInputError(
      "Source input must be an Ashby job board slug or a jobs.ashbyhq.com URL",
    );
  }

  if (host === ASHBY_JOBS_HOST) {
    return {
      provider: "ashby",
      externalId: extractBoardSlugFromPathname(url.pathname),
    };
  }

  throw new InvalidAshbySourceInputError(
    "Source input must be an Ashby job board slug or a jobs.ashbyhq.com URL",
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

  if (trimmed.includes("jobs.ashbyhq.com")) {
    return `https://${trimmed.replace(/^\/+/, "")}`;
  }

  return null;
}

export function parseAshbySourceInput(input: string): ParsedAshbySourceInput {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new InvalidAshbySourceInputError("Source input must not be empty");
  }

  const urlCandidate = toUrlCandidate(trimmed);
  if (urlCandidate !== null) {
    return parseAshbyUrl(urlCandidate);
  }

  if (trimmed.includes("://") || trimmed.includes("/")) {
    throw new InvalidAshbySourceInputError(
      "Source input URL is not a recognized Ashby careers URL",
    );
  }

  return {
    provider: "ashby",
    externalId: normalizeBoardSlug(trimmed),
  };
}
