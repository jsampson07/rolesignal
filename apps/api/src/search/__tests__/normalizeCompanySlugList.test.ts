import { describe, expect, it } from "vitest";

import { normalizeCompanySlugList } from "../normalizeCompanySlugList.js";

describe("normalizeCompanySlugList", () => {
  it("normalizes, trims, and lowercases slugs", () => {
    expect(normalizeCompanySlugList([" Lumina-Software ", "Harbor_Analytics"])).toEqual([
      "lumina-software",
      "harbor-analytics",
    ]);
  });

  it("deduplicates slugs while preserving first-seen order", () => {
    expect(
      normalizeCompanySlugList(["lumina-software", "lumina-software", "harbor-analytics"]),
    ).toEqual(["lumina-software", "harbor-analytics"]);
  });

  it("drops blank entries", () => {
    expect(normalizeCompanySlugList(["lumina-software", "   ", ""])).toEqual([
      "lumina-software",
    ]);
  });

  it("returns an empty array when all entries are blank", () => {
    expect(normalizeCompanySlugList(["", "   "])).toEqual([]);
  });

  it("throws when a slug has invalid format", () => {
    expect(() => normalizeCompanySlugList(["###"])).toThrow(
      'Company slug must be a non-empty kebab-case value (letters, numbers, and hyphens): "###"',
    );
  });
});
