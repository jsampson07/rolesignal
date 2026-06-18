import type { MatchCategory, MatchTier, SearchResultItem } from "../types/search.js";

const STRONG_MATCH_MIN_SCORE = 75;
const GOOD_MATCH_MIN_SCORE = 50;
const POSSIBLE_MATCH_MIN_SCORE = 25;

const MATCH_TIER_LABELS: Record<MatchTier, string> = {
  strong: "Strong match",
  good: "Good match",
  possible: "Possible match",
  weak: "Low-confidence match",
};

const MATCH_CATEGORY_LABELS: Record<Exclude<MatchCategory, "strict">, string> = {
  related: "Related match",
  broader_fallback: "Broader match",
};

export function classifyMatchTierFromScore(score: number): MatchTier {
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

export function resolveMatchTier(result: Pick<SearchResultItem, "score" | "matchTier">): MatchTier {
  return result.matchTier ?? classifyMatchTierFromScore(result.score);
}

export function resolveMatchCategory(
  result: Pick<SearchResultItem, "matchCategory" | "isFallbackMatch">,
): MatchCategory {
  if (result.isFallbackMatch === true) {
    return "broader_fallback";
  }

  return result.matchCategory ?? "strict";
}

export function getMatchTierLabel(tier: MatchTier): string {
  return MATCH_TIER_LABELS[tier];
}

export function getMatchCategoryLabel(category: MatchCategory): string | null {
  if (category === "strict") {
    return null;
  }

  return MATCH_CATEGORY_LABELS[category];
}

export function matchTierClassName(tier: MatchTier): string {
  return `job-badge job-badge--match-tier job-badge--match-tier-${tier}`;
}

export function matchCategoryClassName(category: MatchCategory): string {
  return `job-badge job-badge--match-category job-badge--match-category-${category.replace("_", "-")}`;
}

export function formatMatchScoreLabel(score: number): string {
  return `Score ${score}`;
}

export type SearchResultSectionHeading = {
  title: string;
  detail?: string;
};

export function getSearchResultSectionHeading(
  category: MatchCategory,
  matchGrouping?: {
    strictMatchCount: number;
    relatedMatchCount: number;
    fallbackActivated: boolean;
  },
): SearchResultSectionHeading | null {
  if (category === "broader_fallback") {
    return {
      title: "Broader matches",
      detail: matchGrouping?.fallbackActivated
        ? "These roles are related to your search, but not strict specialization matches."
        : undefined,
    };
  }

  if (category === "related") {
    return {
      title: "Related matches",
      detail: "These roles are close to your search but not an exact specialization match.",
    };
  }

  if (category === "strict" && matchGrouping && matchGrouping.relatedMatchCount > 0) {
    return {
      title: "Direct matches",
    };
  }

  return null;
}

export function shouldShowSearchResultSectionHeading(
  category: MatchCategory,
  previousCategory: MatchCategory | null,
  matchGrouping?: {
    strictMatchCount: number;
    relatedMatchCount: number;
    fallbackActivated: boolean;
  },
): boolean {
  if (previousCategory === category) {
    return false;
  }

  return getSearchResultSectionHeading(category, matchGrouping) !== null;
}
