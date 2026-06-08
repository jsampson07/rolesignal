import { InvalidGreenhouseSourceInputError } from "./greenhouse-source-input.errors.js";

export type ParsedGreenhouseSourceInput = {
  provider: "greenhouse";
  externalId: string;
};

const BOARD_TOKEN_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;

const GREENHOUSE_BOARDS_HOST = "boards.greenhouse.io";
const GREENHOUSE_API_HOST = "boards-api.greenhouse.io";

const UNSUPPORTED_HOST_PATTERNS: Array<{
  test: (host: string) => boolean;
  message: string;
}> = [
  {
    test: (host) => host.includes("lever.co"),
    message: "Lever sources are not supported yet",
  },
  {
    test: (host) => host.includes("myworkdayjobs.com"),
    message: "Workday sources are not supported yet",
  },
  {
    test: (host) => host.includes("ashbyhq.com"),
    message: 'Select Ashby as the provider to register Ashby job boards',
  },
];

function normalizeBoardToken(token: string): string {
  const trimmed = token.trim();
  if (!BOARD_TOKEN_PATTERN.test(trimmed)) {
    throw new InvalidGreenhouseSourceInputError(
      "Greenhouse board token must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
      "invalid",
    );
  }

  return trimmed;
}

function extractBoardTokenFromBoardsHost(pathname: string): string {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new InvalidGreenhouseSourceInputError(
      "Greenhouse careers URL must include a board token",
      "invalid",
    );
  }

  return normalizeBoardToken(segments[0]);
}

function extractBoardTokenFromApiHost(pathname: string): string {
  const match = pathname.match(/^\/v1\/boards\/([^/]+)(?:\/jobs)?\/?$/i);
  if (match === null) {
    throw new InvalidGreenhouseSourceInputError(
      "Greenhouse API URL must match /v1/boards/{board_token}/jobs",
      "invalid",
    );
  }

  return normalizeBoardToken(decodeURIComponent(match[1]));
}

function assertNotUnsupportedHost(host: string): void {
  for (const pattern of UNSUPPORTED_HOST_PATTERNS) {
    if (pattern.test(host)) {
      throw new InvalidGreenhouseSourceInputError(pattern.message, "unsupported");
    }
  }
}

function parseGreenhouseUrl(input: string): ParsedGreenhouseSourceInput {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new InvalidGreenhouseSourceInputError(
      "Source input URL is not valid",
      "invalid",
    );
  }

  const host = url.hostname.toLowerCase();
  assertNotUnsupportedHost(host);

  if (host === GREENHOUSE_BOARDS_HOST) {
    return {
      provider: "greenhouse",
      externalId: extractBoardTokenFromBoardsHost(url.pathname),
    };
  }

  if (host === GREENHOUSE_API_HOST) {
    return {
      provider: "greenhouse",
      externalId: extractBoardTokenFromApiHost(url.pathname),
    };
  }

  throw new InvalidGreenhouseSourceInputError(
    "Source input must be a Greenhouse board token or a boards.greenhouse.io / boards-api.greenhouse.io URL",
    "invalid",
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

  if (trimmed.includes("greenhouse.io")) {
    return `https://${trimmed.replace(/^\/+/, "")}`;
  }

  return null;
}

export function parseGreenhouseSourceInput(input: string): ParsedGreenhouseSourceInput {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new InvalidGreenhouseSourceInputError(
      "Source input must not be empty",
      "invalid",
    );
  }

  const urlCandidate = toUrlCandidate(trimmed);
  if (urlCandidate !== null) {
    return parseGreenhouseUrl(urlCandidate);
  }

  if (trimmed.includes("://") || trimmed.includes("/")) {
    throw new InvalidGreenhouseSourceInputError(
      "Source input URL is not a recognized Greenhouse board URL",
      "invalid",
    );
  }

  return {
    provider: "greenhouse",
    externalId: normalizeBoardToken(trimmed),
  };
}
