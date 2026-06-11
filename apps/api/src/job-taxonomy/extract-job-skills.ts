import { SKILL_DEFINITIONS } from "./skill-registry.js";
import type { ExtractJobSkillsInput, SkillDefinition } from "./skill.types.js";

const PUNCTUATION_PATTERN = /[.,/()[\]{}:;"'`]+/g;

function stripHtmlTags(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#?\w+;/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

function normalizeSkillSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(PUNCTUATION_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildCaseInsensitiveTermPattern(term: string): RegExp {
  const normalizedTerm = normalizeSkillSearchText(term);
  const pattern = normalizedTerm
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .map(escapeRegExp)
    .join("\\s+");

  return new RegExp(`\\b${pattern}\\b`, "i");
}

function buildCaseSensitiveTermPattern(term: string): RegExp {
  const pattern = term
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .map(escapeRegExp)
    .join("\\s+");

  return new RegExp(`\\b${pattern}\\b`);
}

function buildSkillExtractionText(input: ExtractJobSkillsInput): {
  originalText: string;
  normalizedText: string;
} {
  const title = input.title.trim();
  const description = input.description?.trim() ?? "";
  const plainDescription =
    description.length > 0 ? stripHtmlTags(description) : "";

  const parts = [title, plainDescription].filter((part) => part.length > 0);
  const originalText = parts.join("\n");

  return {
    originalText,
    normalizedText: normalizeSkillSearchText(originalText),
  };
}

function getMatchSortKey(definition: SkillDefinition): number {
  if (definition.strategy.kind === "regex") {
    return definition.strategy.pattern.source.length;
  }

  const longestTerm = definition.strategy.terms.reduce(
    (longest, term) => Math.max(longest, term.length),
    0,
  );

  return longestTerm;
}

function matchesSkillDefinition(
  definition: SkillDefinition,
  originalText: string,
  normalizedText: string,
): boolean {
  const strategy = definition.strategy;

  if (strategy.kind === "regex") {
    return strategy.pattern.test(originalText);
  }

  const searchText =
    strategy.kind === "case_sensitive" ? originalText : normalizedText;

  return strategy.terms.some((term) => {
    const pattern =
      strategy.kind === "case_sensitive"
        ? buildCaseSensitiveTermPattern(term)
        : buildCaseInsensitiveTermPattern(term);

    return pattern.test(searchText);
  });
}

const SORTED_SKILL_DEFINITIONS = [...SKILL_DEFINITIONS].sort(
  (left, right) => getMatchSortKey(right) - getMatchSortKey(left),
);

const SKILL_DEFINITIONS_BY_CANONICAL = new Map(
  SKILL_DEFINITIONS.map((definition) => [definition.canonical, definition]),
);

function stripSkillDefinitionTokens(
  normalizedQuery: string,
  definition: SkillDefinition,
): string {
  const strategy = definition.strategy;

  if (strategy.kind === "regex") {
    const flags = strategy.pattern.flags.includes("i") ? "gi" : "g";
    const pattern = new RegExp(strategy.pattern.source, flags);
    return normalizedQuery.replace(pattern, " ");
  }

  if (strategy.kind === "case_sensitive") {
    return normalizedQuery;
  }

  let stripped = normalizedQuery;
  for (const term of strategy.terms) {
    const pattern = buildCaseInsensitiveTermPattern(term);
    stripped = stripped.replace(pattern, " ");
  }

  return stripped;
}

/** Remove parsed skill tokens from a normalized query without naive substring replacement. */
export function stripSkillTokensFromNormalizedQuery(
  normalizedQuery: string,
  requestedSkills: readonly string[],
): string {
  const sortedSkills = [...requestedSkills].sort((left, right) => {
    const leftDefinition = SKILL_DEFINITIONS_BY_CANONICAL.get(left);
    const rightDefinition = SKILL_DEFINITIONS_BY_CANONICAL.get(right);
    const leftKey = leftDefinition ? getMatchSortKey(leftDefinition) : 0;
    const rightKey = rightDefinition ? getMatchSortKey(rightDefinition) : 0;
    return rightKey - leftKey;
  });

  let stripped = normalizedQuery;
  for (const skill of sortedSkills) {
    const definition = SKILL_DEFINITIONS_BY_CANONICAL.get(skill);
    if (!definition) {
      continue;
    }

    stripped = stripSkillDefinitionTokens(stripped, definition);
  }

  return normalizeSkillSearchText(stripped);
}

export function extractJobSkills(input: ExtractJobSkillsInput): string[] {
  const { originalText, normalizedText } = buildSkillExtractionText(input);

  if (originalText.length === 0) {
    return [];
  }

  const matched = new Set<string>();

  for (const definition of SORTED_SKILL_DEFINITIONS) {
    if (matchesSkillDefinition(definition, originalText, normalizedText)) {
      matched.add(definition.canonical);

      // Golang is an alias-style canonical; collapse to Go when both appear.
      if (definition.canonical === "Golang") {
        matched.add("Go");
        matched.delete("Golang");
      }
    }
  }

  return [...matched].sort((left, right) => left.localeCompare(right));
}
