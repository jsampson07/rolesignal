import { describe, expect, it } from "vitest";

import {
  formatMatchScoreLabel,
  getMatchCategoryLabel,
  getMatchTierLabel,
  matchCategoryClassName,
  matchTierClassName,
  resolveMatchCategory,
  resolveMatchTier,
} from "../../utils/matchPresentation.js";

describe("SearchResultCard presentation helpers", () => {
  it("builds tier and category badge content for strict matches", () => {
    const result = {
      score: 88,
      matchTier: "strong" as const,
      matchCategory: "strict" as const,
      isFallbackMatch: false,
    };

    expect(getMatchTierLabel(resolveMatchTier(result))).toBe("Strong match");
    expect(formatMatchScoreLabel(result.score)).toBe("Score 88");
    expect(getMatchCategoryLabel(resolveMatchCategory(result))).toBeNull();
    expect(matchTierClassName("strong")).toContain("job-badge--match-tier-strong");
  });

  it("builds broader match category badges for fallback results", () => {
    const result = {
      score: 62,
      matchTier: "good" as const,
      matchCategory: "broader_fallback" as const,
      isFallbackMatch: true,
    };

    expect(getMatchCategoryLabel(resolveMatchCategory(result))).toBe("Broader match");
    expect(matchCategoryClassName("broader_fallback")).toContain(
      "job-badge--match-category-broader-fallback",
    );
  });

  it("degrades gracefully for legacy saved-search matches", () => {
    expect(resolveMatchTier({ score: 63 })).toBe("good");
    expect(resolveMatchCategory({})).toBe("strict");
  });
});
