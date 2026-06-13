import type { AtsSignalMatchType, RawAtsSignal } from "./source-candidate.types.js";

const ATTRIBUTE_URL_PATTERN =
  /(?:href|src|action)\s*=\s*["']([^"']+)["']/gi;

const GREENHOUSE_BOARD_URL_PATTERN =
  /boards\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-zA-Z0-9][a-zA-Z0-9_-]{0,127})/gi;

const GREENHOUSE_API_URL_PATTERN =
  /boards-api\.greenhouse\.io\/v1\/boards\/([^/"'\s?]+)/gi;

const LEVER_JOBS_URL_PATTERN =
  /jobs\.lever\.co\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,127})/gi;

const ASHBY_JOBS_URL_PATTERN =
  /jobs\.ashbyhq\.com\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,127})/gi;

function confidenceForAttributeUrl(url: string): number {
  const lower = url.toLowerCase();

  if (lower.includes("boards.greenhouse.io/")) {
    return lower.includes("embed/") ? 0.85 : 0.95;
  }

  if (lower.includes("boards-api.greenhouse.io/")) {
    return 0.85;
  }

  if (lower.includes("jobs.lever.co/")) {
    return 0.95;
  }

  if (lower.includes("jobs.ashbyhq.com/")) {
    return 0.95;
  }

  return 0.8;
}

function confidenceForMatchType(matchType: AtsSignalMatchType): number {
  if (matchType === "href") {
    return 0.95;
  }

  if (matchType === "iframe") {
    return 0.9;
  }

  if (matchType === "script") {
    return 0.9;
  }

  return 0.8;
}

function inferMatchTypeFromContext(html: string, index: number): AtsSignalMatchType {
  const windowStart = Math.max(0, index - 40);
  const snippet = html.slice(windowStart, index).toLowerCase();

  if (snippet.includes("<iframe")) {
    return "iframe";
  }

  if (snippet.includes("<script")) {
    return "script";
  }

  return "href";
}

function addSignal(
  signals: RawAtsSignal[],
  seen: Set<string>,
  raw: string,
  matchType: AtsSignalMatchType,
  confidence: number,
): void {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return;
  }

  const key = `${matchType}:${trimmed}`;
  if (seen.has(key)) {
    return;
  }

  seen.add(key);
  signals.push({ raw: trimmed, matchType, confidence });
}

function extractAttributeUrls(html: string, signals: RawAtsSignal[], seen: Set<string>): void {
  for (const match of html.matchAll(ATTRIBUTE_URL_PATTERN)) {
    const url = match[1];
    if (url === undefined) {
      continue;
    }

    const lower = url.toLowerCase();
    if (
      !lower.includes("greenhouse.io") &&
      !lower.includes("lever.co") &&
      !lower.includes("ashbyhq.com")
    ) {
      continue;
    }

    addSignal(signals, seen, url, "href", confidenceForAttributeUrl(url));
  }
}

function extractRegexMatches(
  html: string,
  pattern: RegExp,
  signals: RawAtsSignal[],
  seen: Set<string>,
  toRaw: (match: RegExpExecArray) => string,
): void {
  const regex = new RegExp(pattern.source, pattern.flags);

  let match = regex.exec(html);
  while (match !== null) {
    const raw = toRaw(match);
    const matchType = inferMatchTypeFromContext(html, match.index);
    addSignal(signals, seen, raw, matchType, confidenceForMatchType(matchType));
    match = regex.exec(html);
  }
}

export function extractAtsSignalsFromHtml(html: string): RawAtsSignal[] {
  const signals: RawAtsSignal[] = [];
  const seen = new Set<string>();

  extractAttributeUrls(html, signals, seen);

  extractRegexMatches(html, GREENHOUSE_BOARD_URL_PATTERN, signals, seen, (match) => {
    const token = match[1];
    return `https://boards.greenhouse.io/${token}`;
  });

  extractRegexMatches(html, GREENHOUSE_API_URL_PATTERN, signals, seen, (match) => {
    const token = match[1];
    return `https://boards-api.greenhouse.io/v1/boards/${token}/jobs`;
  });

  extractRegexMatches(html, LEVER_JOBS_URL_PATTERN, signals, seen, (match) => {
    const slug = match[1];
    return `https://jobs.lever.co/${slug}`;
  });

  extractRegexMatches(html, ASHBY_JOBS_URL_PATTERN, signals, seen, (match) => {
    const slug = match[1];
    return `https://jobs.ashbyhq.com/${slug}`;
  });

  return signals;
}
