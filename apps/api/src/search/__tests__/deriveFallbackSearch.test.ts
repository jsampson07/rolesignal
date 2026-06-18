import { describe, expect, it } from "vitest";

import {
  buildFallbackPlan,
  buildInactiveMatchGrouping,
  isFallbackEligible,
} from "../deriveFallbackSearch.js";
import { parseQueryIntent } from "../parseQueryIntent.js";

describe("isFallbackEligible", () => {
  it("allows strict entry-level software specialization queries", () => {
    expect(isFallbackEligible(parseQueryIntent("entry level frontend"))).toBe(true);
    expect(isFallbackEligible(parseQueryIntent("entry level backend"))).toBe(true);
    expect(isFallbackEligible(parseQueryIntent("entry level full stack"))).toBe(true);
  });

  it("does not allow broad entry-level software engineer queries", () => {
    expect(isFallbackEligible(parseQueryIntent("entry level software engineer"))).toBe(false);
  });

  it("does not allow broad category queries", () => {
    expect(isFallbackEligible(parseQueryIntent("engineering"))).toBe(false);
    expect(isFallbackEligible(parseQueryIntent("backend"))).toBe(false);
  });

  it("does not allow non-entry strict specialization queries in v1", () => {
    expect(isFallbackEligible(parseQueryIntent("backend engineer"))).toBe(false);
  });
});

describe("buildFallbackPlan", () => {
  it("builds entry-level SWE fallback for strict frontend queries", () => {
    const plan = buildFallbackPlan(parseQueryIntent("entry level frontend"));

    expect(plan).toEqual({
      fallbackQuery: "entry level software engineer",
      matchGrouping: {
        fallbackReason: "No strict entry-level frontend matches found.",
        fallbackDetail:
          "Showing broader entry-level software engineering roles instead.",
      },
    });
  });

  it("builds entry-level SWE fallback for strict backend queries", () => {
    const plan = buildFallbackPlan(parseQueryIntent("entry level backend"));

    expect(plan?.fallbackQuery).toBe("entry level software engineer");
    expect(plan?.matchGrouping.fallbackReason).toBe(
      "No strict entry-level backend matches found.",
    );
  });

  it("returns null for ineligible queries", () => {
    expect(buildFallbackPlan(parseQueryIntent("entry level software engineer"))).toBeNull();
    expect(buildFallbackPlan(parseQueryIntent("engineering"))).toBeNull();
  });
});

describe("buildInactiveMatchGrouping", () => {
  it("returns inactive fallback metadata", () => {
    expect(buildInactiveMatchGrouping(2, 1)).toEqual({
      strictMatchCount: 2,
      relatedMatchCount: 1,
      fallbackMatchCount: 0,
      fallbackActivated: false,
      fallbackReason: null,
      fallbackDetail: null,
    });
  });
});
