import { describe, expect, it } from "vitest";

import {
  classifyMatchTierFromScore,
  formatMatchScoreLabel,
  getMatchCategoryLabel,
  getMatchTierLabel,
  getSearchResultSectionHeading,
  resolveMatchCategory,
  resolveMatchTier,
  shouldShowSearchResultSectionHeading,
} from "../matchPresentation.js";

describe("matchPresentation", () => {
  describe("classifyMatchTierFromScore", () => {
    it("maps score ranges to match tiers", () => {
      expect(classifyMatchTierFromScore(100)).toBe("strong");
      expect(classifyMatchTierFromScore(75)).toBe("strong");
      expect(classifyMatchTierFromScore(74)).toBe("good");
      expect(classifyMatchTierFromScore(50)).toBe("good");
      expect(classifyMatchTierFromScore(49)).toBe("possible");
      expect(classifyMatchTierFromScore(25)).toBe("possible");
      expect(classifyMatchTierFromScore(24)).toBe("weak");
    });
  });

  describe("resolveMatchTier", () => {
    it("prefers explicit matchTier when present", () => {
      expect(resolveMatchTier({ score: 20, matchTier: "good" })).toBe("good");
    });

    it("derives matchTier from score for legacy results", () => {
      expect(resolveMatchTier({ score: 82 })).toBe("strong");
    });
  });

  describe("resolveMatchCategory", () => {
    it("treats fallback matches as broader_fallback", () => {
      expect(
        resolveMatchCategory({
          isFallbackMatch: true,
          matchCategory: "strict",
        }),
      ).toBe("broader_fallback");
    });

    it("defaults missing category to strict", () => {
      expect(resolveMatchCategory({})).toBe("strict");
    });
  });

  describe("labels", () => {
    it("returns human-readable tier labels", () => {
      expect(getMatchTierLabel("strong")).toBe("Strong match");
      expect(getMatchTierLabel("weak")).toBe("Low-confidence match");
    });

    it("returns category labels only for non-strict categories", () => {
      expect(getMatchCategoryLabel("strict")).toBeNull();
      expect(getMatchCategoryLabel("related")).toBe("Related match");
      expect(getMatchCategoryLabel("broader_fallback")).toBe("Broader match");
    });

    it("formats score labels", () => {
      expect(formatMatchScoreLabel(87)).toBe("Score 87");
    });
  });

  describe("section headings", () => {
    it("shows direct matches when related results also exist", () => {
      expect(
        getSearchResultSectionHeading("strict", {
          strictMatchCount: 2,
          relatedMatchCount: 1,
          fallbackActivated: false,
        }),
      ).toEqual({
        title: "Direct matches",
      });
    });

    it("shows broader matches for fallback sections", () => {
      expect(
        getSearchResultSectionHeading("broader_fallback", {
          strictMatchCount: 0,
          relatedMatchCount: 0,
          fallbackActivated: true,
        }),
      ).toEqual({
        title: "Broader matches",
        detail:
          "These roles are related to your search, but not strict specialization matches.",
      });
    });

    it("shows a heading only when the category changes", () => {
      expect(
        shouldShowSearchResultSectionHeading("related", "strict", {
          strictMatchCount: 1,
          relatedMatchCount: 1,
          fallbackActivated: false,
        }),
      ).toBe(true);
      expect(
        shouldShowSearchResultSectionHeading("related", "related", {
          strictMatchCount: 1,
          relatedMatchCount: 1,
          fallbackActivated: false,
        }),
      ).toBe(false);
    });
  });
});
