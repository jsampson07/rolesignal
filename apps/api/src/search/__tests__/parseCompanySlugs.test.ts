import { describe, expect, it } from "vitest";

import { parseCompanySlugs } from "../parseCompanySlugs.js";

describe("parseCompanySlugs", () => {
  it("splits comma-separated slugs", () => {
    expect(parseCompanySlugs("lumina-software,harbor-analytics")).toEqual([
      "lumina-software",
      "harbor-analytics",
    ]);
  });

  it("trims whitespace around each slug", () => {
    expect(parseCompanySlugs(" lumina-software , harbor-analytics ")).toEqual([
      "lumina-software",
      "harbor-analytics",
    ]);
  });

  it("drops empty segments", () => {
    expect(parseCompanySlugs("lumina-software,,harbor-analytics,")).toEqual([
      "lumina-software",
      "harbor-analytics",
    ]);
  });

  it("deduplicates slugs", () => {
    expect(parseCompanySlugs("lumina-software,lumina-software,harbor-analytics")).toEqual([
      "lumina-software",
      "harbor-analytics",
    ]);
  });

  it("returns an empty array when all segments are blank", () => {
    expect(parseCompanySlugs(" , , ")).toEqual([]);
    expect(parseCompanySlugs("")).toEqual([]);
  });
});
