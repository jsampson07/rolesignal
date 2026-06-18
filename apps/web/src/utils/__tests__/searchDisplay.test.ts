import { describe, expect, it } from "vitest";

import { buildCheckSuccessMessage, buildSearchSummary } from "../searchDisplay.js";

describe("searchDisplay", () => {
  describe("buildSearchSummary", () => {
    it("returns a count summary when results exist", () => {
      expect(buildSearchSummary("software engineer", 3, "all companies")).toEqual({
        kind: "count",
        message: '3 results for "software engineer" across all companies.',
      });
    });

    it("uses singular result copy for one match", () => {
      expect(buildSearchSummary("software engineer", 1, "Acme Corp")).toEqual({
        kind: "count",
        message: '1 result for "software engineer" across Acme Corp.',
      });
    });

    it("returns structured empty copy for no matches across all companies", () => {
      expect(buildSearchSummary("staff engineer", 0, "all companies")).toEqual({
        kind: "empty",
        variant: "normal",
        headline: "No roles matched your search.",
        detail: '"staff engineer" across all companies.',
        tip: "Try broadening your query or using different role wording.",
      });
    });

    it("returns company-scoped guidance when filters are applied", () => {
      expect(buildSearchSummary("data engineer", 0, "Acme Corp")).toEqual({
        kind: "empty",
        variant: "normal",
        headline: "No roles matched your search.",
        detail: '"data engineer" across Acme Corp.',
        tip: "Try removing company filters or broadening your query.",
      });
    });

    it("returns fallback summary copy when broader results are shown", () => {
      expect(
        buildSearchSummary("entry level frontend", 2, "all companies", {
          fallbackActivated: true,
          fallbackReason: "No strict entry-level frontend matches found.",
          fallbackDetail:
            "Showing broader entry-level software engineering roles instead.",
        }),
      ).toEqual({
        kind: "fallback",
        headline: "No strict entry-level frontend matches found.",
        detail: "Showing broader entry-level software engineering roles instead.",
        resultMessage: '2 results for "entry level frontend" across all companies.',
      });
    });
  });

  describe("buildCheckSuccessMessage", () => {
    it("describes a check with no current matches", () => {
      expect(buildCheckSuccessMessage(0, 0)).toBe("Check saved. No roles currently match this search.");
    });

    it("describes a check with matches but no new ones", () => {
      expect(buildCheckSuccessMessage(0, 4)).toBe("Check saved. No new matches since your last check.");
    });

    it("describes a check with one new match", () => {
      expect(buildCheckSuccessMessage(1, 5)).toBe("Check saved. 1 new match found.");
    });

    it("describes a check with multiple new matches", () => {
      expect(buildCheckSuccessMessage(3, 10)).toBe("Check saved. 3 new matches found.");
    });
  });
});
