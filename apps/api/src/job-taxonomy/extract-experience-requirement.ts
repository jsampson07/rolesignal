import type {
  ExperienceConfidence,
  ExperienceRequirement,
  ExtractExperienceRequirementInput,
} from "./experience.types.js";

const PUNCTUATION_PATTERN = /[.,/()[\]{}:;"'`]+/g;
const UNICODE_DASH_PATTERN = /[\u2013\u2014\u2212]/g;
const SPACED_NUMERIC_RANGE_PATTERN = /(\d)\s*-\s*(\d)/g;
const RANGE_SEPARATOR_PATTERN = /\s*(?:-|to)\s*/;
const MAX_YEARS = 40;
const MAX_MONTHS = 24;
const MAX_REQUIREMENT_TEXT_LENGTH = 200;

const ENTRY_PHRASE_PATTERN = /\b(?:new grad(?:uate)?s?|recent grad(?:uate)?s?|entry level)\b/;

const FALSE_POSITIVE_LOCAL_WINDOW_PADDING = 60;

const FALSE_POSITIVE_PATTERNS = [
  /\b401\s*k\b/i,
  /\b24\s*\/\s*7\b/i,
  /\b24\s*x\s*7\b/i,
  /\b\d{1,3}(?:,\d{3})+\+?\s*users?\b/i,
  /\bteam of \d+\b/i,
  /\b\d+\s+days?\s+(?:per|a)\s+week\b/i,
  /\b\d+\s+hours?\s+(?:per|a)\s+week\b/i,
] as const;

type CandidateKind = "no-experience" | "range" | "point" | "entry-phrase";

type PatternMatch = {
  minYears: number;
  maxYears: number | null;
  confidence: ExperienceConfidence;
  matchedText: string;
};

type CollectedMatch = PatternMatch & {
  matchIndex: number;
  matchLength: number;
  kind: CandidateKind;
  comparisonMinYears: number;
};

function normalizeExtractionText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(UNICODE_DASH_PATTERN, "-")
    .replace(SPACED_NUMERIC_RANGE_PATTERN, "$1-$2")
    .replace(/(?<!\d)-(?!\d)/g, " ")
    .replace(PUNCTUATION_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateRequirementText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_REQUIREMENT_TEXT_LENGTH) {
    return trimmed;
  }

  return `${trimmed.slice(0, MAX_REQUIREMENT_TEXT_LENGTH - 3)}...`;
}

function isPlausibleYears(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_YEARS;
}

function isPlausibleMonths(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_MONTHS;
}

function containsFalsePositive(text: string): boolean {
  return FALSE_POSITIVE_PATTERNS.some((pattern) => pattern.test(text));
}

function getMatchLocalWindow(
  normalized: string,
  matchIndex: number,
  matchLength: number,
): string {
  const start = Math.max(0, matchIndex - FALSE_POSITIVE_LOCAL_WINDOW_PADDING);
  const end = Math.min(
    normalized.length,
    matchIndex + matchLength + FALSE_POSITIVE_LOCAL_WINDOW_PADDING,
  );

  return normalized.slice(start, end);
}

function isFalsePositiveCandidate(
  normalized: string,
  matchIndex: number,
  matchLength: number,
): boolean {
  return containsFalsePositive(
    getMatchLocalWindow(normalized, matchIndex, matchLength),
  );
}

function toGlobalRegex(regex: RegExp): RegExp {
  if (regex.flags.includes("g")) {
    return regex;
  }

  return new RegExp(regex.source, `${regex.flags}g`);
}

function sliceOriginalPhrase(source: string, normalized: string, start: number, length: number): string {
  const normalizedSlice = normalized.slice(start, start + length);
  const index = source.toLowerCase().indexOf(normalizedSlice);
  if (index === -1) {
    return truncateRequirementText(normalizedSlice);
  }

  return truncateRequirementText(source.slice(index, index + normalizedSlice.length));
}

function toStoredMinYears(comparisonMinYears: number): number {
  if (Number.isInteger(comparisonMinYears)) {
    return comparisonMinYears;
  }

  return Math.ceil(comparisonMinYears);
}

function pickEarliestMatch<T extends { matchIndex: number }>(matches: T[]): T {
  return matches.reduce((earliest, current) =>
    current.matchIndex < earliest.matchIndex ? current : earliest,
  );
}

function countAgreeingPoints(
  points: CollectedMatch[],
  comparisonMinYears: number,
): number {
  return points.filter((point) => point.comparisonMinYears === comparisonMinYears).length;
}

function withSelectionConfidence(
  match: PatternMatch,
  points: CollectedMatch[],
  comparisonMinYears: number | null,
): PatternMatch {
  if (match.confidence === "medium") {
    return match;
  }

  if (comparisonMinYears !== null && countAgreeingPoints(points, comparisonMinYears) >= 2) {
    return { ...match, confidence: "high" };
  }

  if (match.maxYears !== null && points.length >= 2) {
    return { ...match, confidence: "high" };
  }

  return { ...match, confidence: "high" };
}

function formatPointWinner(
  points: CollectedMatch[],
  comparisonMinYears: number,
): PatternMatch {
  const winners = points.filter((point) => point.comparisonMinYears === comparisonMinYears);
  const winner = pickEarliestMatch(winners);

  return withSelectionConfidence(
    {
      minYears: toStoredMinYears(comparisonMinYears),
      maxYears: null,
      confidence: winner.confidence,
      matchedText: winner.matchedText,
    },
    points,
    comparisonMinYears,
  );
}

function selectBestNumericRequirement(candidates: CollectedMatch[]): PatternMatch {
  const ranges = candidates.filter(
    (candidate): candidate is CollectedMatch & { maxYears: number } =>
      candidate.kind === "range" && candidate.maxYears !== null,
  );
  const points = candidates.filter((candidate) => candidate.kind === "point");

  if (ranges.length === 0) {
    const strongestPointValue = Math.max(...points.map((point) => point.comparisonMinYears));
    return formatPointWinner(points, strongestPointValue);
  }

  if (points.length === 0) {
    return pickEarliestMatch(ranges);
  }

  const strongestPointValue = Math.max(...points.map((point) => point.comparisonMinYears));
  const containingRanges = ranges.filter(
    (range) =>
      strongestPointValue >= range.minYears && strongestPointValue <= range.maxYears,
  );

  if (containingRanges.length > 0) {
    const rangeWinner = pickEarliestMatch(containingRanges);
    return withSelectionConfidence(rangeWinner, points, strongestPointValue);
  }

  const minRangeFloor = Math.min(...ranges.map((range) => range.minYears));
  if (strongestPointValue < minRangeFloor) {
    const strictestFloor = Math.max(...ranges.map((range) => range.minYears));
    const strictestRanges = ranges.filter((range) => range.minYears === strictestFloor);
    return pickEarliestMatch(strictestRanges);
  }

  return formatPointWinner(points, strongestPointValue);
}

function removeRangeInteriorPointMatches(candidates: CollectedMatch[]): CollectedMatch[] {
  const ranges = candidates.filter(
    (candidate): candidate is CollectedMatch & { maxYears: number } =>
      candidate.kind === "range" && candidate.maxYears !== null,
  );

  return candidates.filter((candidate) => {
    if (candidate.kind !== "point") {
      return true;
    }

    return !ranges.some((range) => {
      const rangeEnd = range.matchIndex + range.matchLength;
      const withinRangeSpan =
        candidate.matchIndex >= range.matchIndex && candidate.matchIndex < rangeEnd;

      return withinRangeSpan && candidate.comparisonMinYears === range.maxYears;
    });
  });
}

function selectBestRequirement(candidates: CollectedMatch[]): PatternMatch | null {
  if (candidates.length === 0) {
    return null;
  }

  const noExperienceCandidates = candidates.filter(
    (candidate) => candidate.kind === "no-experience",
  );
  if (noExperienceCandidates.length > 0) {
    return pickEarliestMatch(noExperienceCandidates);
  }

  const numericCandidates = candidates.filter(
    (candidate) => candidate.kind === "range" || candidate.kind === "point",
  );
  if (numericCandidates.length > 0) {
    return selectBestNumericRequirement(numericCandidates);
  }

  const entryPhraseCandidates = candidates.filter(
    (candidate) => candidate.kind === "entry-phrase",
  );
  if (entryPhraseCandidates.length > 0) {
    return pickEarliestMatch(entryPhraseCandidates);
  }

  return null;
}

function collectAllPatternMatches(
  source: string,
  normalized: string,
  patterns: Array<{
    kind: CandidateKind;
    regex: RegExp;
    resolve: (match: RegExpMatchArray, normalized: string) => PatternMatch | null;
  }>,
): CollectedMatch[] {
  const collected: CollectedMatch[] = [];

  for (const { kind, regex, resolve } of patterns) {
    const globalRegex = toGlobalRegex(regex);

    let match: RegExpExecArray | null = globalRegex.exec(normalized);
    while (match !== null) {
      const matchIndex = match.index;
      const matchLength = match[0].length;

      if (
        matchIndex !== undefined &&
        !isFalsePositiveCandidate(normalized, matchIndex, matchLength)
      ) {
        const resolved = resolve(match, normalized);
        if (resolved !== null) {
          const matchedText = sliceOriginalPhrase(
            source,
            normalized,
            matchIndex,
            matchLength,
          );
          const normalizedSlice = normalized.slice(matchIndex, matchIndex + 40);
          const monthMatch = /^(\d{1,2})\s*months?/.exec(normalizedSlice);
          const comparisonMinYears =
            monthMatch !== null
              ? Number(monthMatch[1]) / 12
              : resolved.minYears;

          collected.push({
            ...resolved,
            matchedText,
            matchIndex,
            matchLength,
            kind,
            comparisonMinYears,
          });
        }
      }

      match = globalRegex.exec(normalized);
    }
  }

  return collected;
}

function descriptionPatterns(): Array<{
  kind: CandidateKind;
  regex: RegExp;
  resolve: (match: RegExpMatchArray, normalized: string) => PatternMatch | null;
}> {
  return [
    {
      kind: "no-experience",
      regex:
        /\bno(?:\s+prior)?\s+experience\s+required\b/,
      resolve: () => ({
        minYears: 0,
        maxYears: 0,
        confidence: "high",
        matchedText: "",
      }),
    },
    {
      kind: "range",
      regex: new RegExp(
        String.raw`\b(\d{1,2})${RANGE_SEPARATOR_PATTERN.source}(\d{1,2})\+?\s*years?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b`,
      ),
      resolve: (match) => {
        const minYears = Number(match[1]);
        const maxYears = Number(match[2]);
        if (!isPlausibleYears(minYears) || !isPlausibleYears(maxYears) || minYears > maxYears) {
          return null;
        }

        return {
          minYears,
          maxYears,
          confidence: "high",
          matchedText: "",
        };
      },
    },
    {
      kind: "point",
      regex:
        /\b(?:at least|minimum of)\s+(\d{1,2})\+?\s*years?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b/,
      resolve: (match) => {
        const minYears = Number(match[1]);
        if (!isPlausibleYears(minYears)) {
          return null;
        }

        return {
          minYears,
          maxYears: null,
          confidence: "high",
          matchedText: "",
        };
      },
    },
    {
      kind: "point",
      regex:
        /\b(\d{1,2})\+\s*years?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b/,
      resolve: (match) => {
        const minYears = Number(match[1]);
        if (!isPlausibleYears(minYears)) {
          return null;
        }

        return {
          minYears,
          maxYears: null,
          confidence: "high",
          matchedText: "",
        };
      },
    },
    {
      kind: "point",
      regex:
        /\b(\d{1,2})\s*years?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b/,
      resolve: (match, normalized) => {
        const minYears = Number(match[1]);
        if (!isPlausibleYears(minYears)) {
          return null;
        }

        const before = normalized.slice(Math.max(0, match.index! - 12), match.index);
        if (/\b(?:at least|minimum of|between)\s*$/.test(before)) {
          return null;
        }

        return {
          minYears,
          maxYears: null,
          confidence: "high",
          matchedText: "",
        };
      },
    },
    {
      kind: "point",
      regex:
        /\b(\d{1,2})\s*months?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b/,
      resolve: (match) => {
        const months = Number(match[1]);
        if (!isPlausibleMonths(months)) {
          return null;
        }

        const comparisonMinYears = months / 12;

        return {
          minYears: toStoredMinYears(comparisonMinYears),
          maxYears: null,
          confidence: "high",
          matchedText: "",
        };
      },
    },
    {
      kind: "entry-phrase",
      regex: ENTRY_PHRASE_PATTERN,
      resolve: () => ({
        minYears: 0,
        maxYears: 0,
        confidence: "medium",
        matchedText: "",
      }),
    },
  ];
}

function findEntryTitleMatch(title: string): PatternMatch | null {
  const normalizedTitle = normalizeExtractionText(title);
  const match = ENTRY_PHRASE_PATTERN.exec(normalizedTitle);

  if (match === null) {
    return null;
  }

  return {
    minYears: 0,
    maxYears: 0,
    confidence: "medium",
    matchedText: sliceOriginalPhrase(title, normalizedTitle, match.index, match[0].length),
  };
}

function toRequirement(match: PatternMatch): ExperienceRequirement {
  return {
    experienceMinYears: match.minYears,
    experienceMaxYears: match.maxYears,
    experienceRequirementText: match.matchedText,
    experienceConfidence: match.confidence,
  };
}

const EMPTY_REQUIREMENT: ExperienceRequirement = {
  experienceMinYears: null,
  experienceMaxYears: null,
  experienceRequirementText: null,
  experienceConfidence: null,
};

export function extractExperienceRequirement(
  input: ExtractExperienceRequirementInput,
): ExperienceRequirement {
  const description = input.description?.trim() ?? "";

  if (description.length > 0) {
    const normalizedDescription = normalizeExtractionText(description);
    const descriptionMatches = removeRangeInteriorPointMatches(
      collectAllPatternMatches(
        description,
        normalizedDescription,
        descriptionPatterns(),
      ),
    );
    const descriptionMatch = selectBestRequirement(descriptionMatches);
    if (descriptionMatch !== null) {
      return toRequirement(descriptionMatch);
    }
  }

  const titleMatch = findEntryTitleMatch(input.title);
  if (titleMatch !== null) {
    return toRequirement(titleMatch);
  }

  return EMPTY_REQUIREMENT;
}
