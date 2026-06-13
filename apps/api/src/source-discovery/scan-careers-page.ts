import type { AtsProvider } from "../connectors/types.js";
import { parseAshbySourceInput } from "./ashby-source-input.js";
import { InvalidAshbySourceInputError } from "./ashby-source-input.errors.js";
import { extractAtsSignalsFromHtml } from "./extract-ats-signals-from-html.js";
import { parseGreenhouseSourceInput } from "./greenhouse-source-input.js";
import { InvalidGreenhouseSourceInputError } from "./greenhouse-source-input.errors.js";
import { parseLeverSourceInput } from "./lever-source-input.js";
import { InvalidLeverSourceInputError } from "./lever-source-input.errors.js";
import type { AtsSignalMatchType, RawDiscoveredCandidate } from "./source-candidate.types.js";

type ParsedCandidateKey = `${AtsProvider}:${string}`;

function canonicalSourceUrl(provider: AtsProvider, externalId: string): string {
  if (provider === "greenhouse") {
    return `https://boards.greenhouse.io/${externalId}`;
  }

  if (provider === "lever") {
    return `https://jobs.lever.co/${externalId}`;
  }

  return `https://jobs.ashbyhq.com/${externalId}`;
}

function tryParseSignal(raw: string): { provider: AtsProvider; externalId: string } | null {
  const greenhouseAttempt = tryParseGreenhouse(raw);
  if (greenhouseAttempt !== null) {
    return greenhouseAttempt;
  }

  const leverAttempt = tryParseLever(raw);
  if (leverAttempt !== null) {
    return leverAttempt;
  }

  return tryParseAshby(raw);
}

function tryParseGreenhouse(
  raw: string,
): { provider: "greenhouse"; externalId: string } | null {
  try {
    const parsed = parseGreenhouseSourceInput(raw);
    return parsed;
  } catch (error) {
    if (error instanceof InvalidGreenhouseSourceInputError) {
      return null;
    }

    throw error;
  }
}

function tryParseLever(raw: string): { provider: "lever"; externalId: string } | null {
  try {
    const parsed = parseLeverSourceInput(raw);
    return parsed;
  } catch (error) {
    if (error instanceof InvalidLeverSourceInputError) {
      return null;
    }

    throw error;
  }
}

function tryParseAshby(raw: string): { provider: "ashby"; externalId: string } | null {
  try {
    const parsed = parseAshbySourceInput(raw);
    return parsed;
  } catch (error) {
    if (error instanceof InvalidAshbySourceInputError) {
      return null;
    }

    throw error;
  }
}

function candidateKey(provider: AtsProvider, externalId: string): ParsedCandidateKey {
  return `${provider}:${externalId}`;
}

function mergeCandidate(
  existing: RawDiscoveredCandidate,
  incoming: {
    sourceUrl: string;
    confidence: number;
    matchedUrl: string;
    matchType: AtsSignalMatchType;
  },
): RawDiscoveredCandidate {
  const matchedUrls = existing.matchedUrls.includes(incoming.matchedUrl)
    ? existing.matchedUrls
    : [...existing.matchedUrls, incoming.matchedUrl];

  const matchTypes = existing.matchTypes.includes(incoming.matchType)
    ? existing.matchTypes
    : [...existing.matchTypes, incoming.matchType];

  return {
    provider: existing.provider,
    externalId: existing.externalId,
    sourceUrl: existing.sourceUrl,
    confidence: Math.max(existing.confidence, incoming.confidence),
    matchedUrls,
    matchTypes,
  };
}

export function scanCareersPageHtml(html: string): RawDiscoveredCandidate[] {
  const signals = extractAtsSignalsFromHtml(html);
  const byKey = new Map<ParsedCandidateKey, RawDiscoveredCandidate>();

  for (const signal of signals) {
    const parsed = tryParseSignal(signal.raw);
    if (parsed === null) {
      continue;
    }

    const key = candidateKey(parsed.provider, parsed.externalId);
    const incoming = {
      sourceUrl: canonicalSourceUrl(parsed.provider, parsed.externalId),
      confidence: signal.confidence,
      matchedUrl: signal.raw,
      matchType: signal.matchType,
    };

    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, {
        provider: parsed.provider,
        externalId: parsed.externalId,
        sourceUrl: incoming.sourceUrl,
        confidence: incoming.confidence,
        matchedUrls: [incoming.matchedUrl],
        matchTypes: [incoming.matchType],
      });
      continue;
    }

    byKey.set(key, mergeCandidate(existing, incoming));
  }

  return [...byKey.values()].sort((left, right) => {
    if (left.provider !== right.provider) {
      return left.provider.localeCompare(right.provider);
    }

    return left.externalId.localeCompare(right.externalId);
  });
}
