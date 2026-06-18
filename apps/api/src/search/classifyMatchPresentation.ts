import {
  adjacentSpecializationSignalLabel,
  generalistFullstackAlignmentSignalLabel,
  isSoftwareSpecializationIntent,
  specializationAlignmentSignalLabel,
} from "./softwareSpecializationAlignment.js";
import type { MatchCategory, MatchTier, QueryIntentV2 } from "./search.types.js";

const STRONG_MATCH_MIN_SCORE = 75;
const GOOD_MATCH_MIN_SCORE = 50;
const POSSIBLE_MATCH_MIN_SCORE = 25;

const STRONG_TITLE_SIGNALS = new Set([
  "exact full title match",
  "exact title match",
  "near-exact full title prefix match",
  "near-exact title prefix match",
]);

const GENERIC_SWE_PENALTY_MARKERS = [
  "generic software engineering fallback below",
  "generic software role without",
] as const;

function hasGenericSwePenalty(penalties: readonly string[]): boolean {
  return penalties.some((penalty) =>
    GENERIC_SWE_PENALTY_MARKERS.some((marker) => penalty.includes(marker)),
  );
}

function hasExplicitSpecializationAlignment(
  intent: QueryIntentV2,
  matchedSignals: readonly string[],
): boolean {
  const specialization = intent.specializationIntent;
  if (!isSoftwareSpecializationIntent(specialization)) {
    return false;
  }

  if (specialization === "fullstack") {
    return (
      matchedSignals.includes(specializationAlignmentSignalLabel("fullstack")) ||
      matchedSignals.includes(generalistFullstackAlignmentSignalLabel())
    );
  }

  return matchedSignals.includes(specializationAlignmentSignalLabel(specialization));
}

function hasAdjacentSpecializationAlignment(matchedSignals: readonly string[]): boolean {
  for (const specialization of ["backend", "frontend", "fullstack"] as const) {
    if (matchedSignals.includes(adjacentSpecializationSignalLabel(specialization))) {
      return true;
    }
  }

  return false;
}

function hasStrongTitleMatch(matchedSignals: readonly string[]): boolean {
  return matchedSignals.some((signal) => STRONG_TITLE_SIGNALS.has(signal));
}

export function classifyMatchTier(score: number): MatchTier {
  if (score >= STRONG_MATCH_MIN_SCORE) {
    return "strong";
  }

  if (score >= GOOD_MATCH_MIN_SCORE) {
    return "good";
  }

  if (score >= POSSIBLE_MATCH_MIN_SCORE) {
    return "possible";
  }

  return "weak";
}

export function classifyPrimaryMatchCategory(
  intent: QueryIntentV2,
  matchedSignals: readonly string[],
  penalties: readonly string[],
): MatchCategory {
  if (hasGenericSwePenalty(penalties)) {
    return "related";
  }

  if (!intent.requiresSpecializationAlignment) {
    return "strict";
  }

  if (hasExplicitSpecializationAlignment(intent, matchedSignals)) {
    return "strict";
  }

  if (intent.hasTitleSpecialization && hasStrongTitleMatch(matchedSignals)) {
    return "strict";
  }

  if (intent.roleFamilyIntent === "data") {
    return "strict";
  }

  if (hasAdjacentSpecializationAlignment(matchedSignals)) {
    return "related";
  }

  return "strict";
}

export function compareMatchCategoryOrder(
  left: MatchCategory,
  right: MatchCategory,
): number {
  const order: Record<MatchCategory, number> = {
    strict: 0,
    related: 1,
    broader_fallback: 2,
  };

  return order[left] - order[right];
}
