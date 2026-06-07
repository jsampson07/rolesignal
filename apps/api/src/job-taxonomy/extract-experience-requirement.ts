import type {
  ExperienceConfidence,
  ExperienceRequirement,
  ExtractExperienceRequirementInput,
} from "./experience.types.js";

const PUNCTUATION_PATTERN = /[.,/()[\]{}:;"'`]+/g;
const MAX_YEARS = 40;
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

type PatternMatch = {
  minYears: number;
  maxYears: number | null;
  confidence: ExperienceConfidence;
  matchedText: string;
};

function normalizeExtractionText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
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

function findFirstPatternMatch(
  source: string,
  normalized: string,
  patterns: Array<{
    regex: RegExp;
    resolve: (match: RegExpMatchArray, normalized: string) => PatternMatch | null;
  }>,
): PatternMatch | null {
  for (const { regex, resolve } of patterns) {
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

          return {
            ...resolved,
            matchedText,
          };
        }
      }

      match = globalRegex.exec(normalized);
    }
  }

  return null;
}

function descriptionPatterns(): Array<{
  regex: RegExp;
  resolve: (match: RegExpMatchArray, normalized: string) => PatternMatch | null;
}> {
  return [
    {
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
      regex:
        /\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\+?\s*years?(?:\s+of)?(?:\s+(?:\w+\s+){0,4})?(?:experience|development|engineering|professional)\b/,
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
    const descriptionMatch = findFirstPatternMatch(
      description,
      normalizedDescription,
      descriptionPatterns(),
    );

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
