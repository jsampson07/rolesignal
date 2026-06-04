import { describe, expect, it } from "vitest";

import {
  deriveSlugFromName,
  isValidSlug,
  normalizeSlugInput,
} from "../company-slug.js";

describe("normalizeSlugInput", () => {
  it("lowercases and replaces non-alphanumeric runs with hyphens", () => {
    expect(normalizeSlugInput("  Acme Corp  ")).toBe("acme-corp");
  });

  it("collapses repeated hyphens and trims edges", () => {
    expect(normalizeSlugInput("---foo---bar---")).toBe("foo-bar");
  });
});

describe("deriveSlugFromName", () => {
  it("derives a slug from the company name", () => {
    expect(deriveSlugFromName("Lumina Software")).toBe("lumina-software");
  });
});

describe("isValidSlug", () => {
  it("accepts kebab-case slugs", () => {
    expect(isValidSlug("stripe")).toBe(true);
    expect(isValidSlug("lumina-software")).toBe(true);
  });

  it("rejects empty and invalid slugs", () => {
    expect(isValidSlug("")).toBe(false);
    expect(isValidSlug("-acme")).toBe(false);
    expect(isValidSlug("acme-")).toBe(false);
    expect(isValidSlug("acme_corp")).toBe(false);
  });
});
