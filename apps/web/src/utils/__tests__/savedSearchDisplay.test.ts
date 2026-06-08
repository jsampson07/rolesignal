import { describe, expect, it } from "vitest";

import type { SavedSearch } from "../../types/saved-search.js";
import type { CompanyResponse } from "../../types/search.js";
import {
  savedSearchMatchesFormState,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../savedSearchDisplay.js";

const companies: CompanyResponse[] = [
  {
    id: "company_1",
    name: "Acme Corp",
    slug: "acme",
    websiteUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "company_2",
    name: "Globex",
    slug: "globex",
    websiteUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const baseSavedSearch: SavedSearch = {
  id: "saved_search_1",
  name: null,
  query: "entry level software engineer",
  companySlugs: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("savedSearchDisplay", () => {
  describe("savedSearchTitle", () => {
    it("uses the saved name when present", () => {
      expect(savedSearchTitle({ ...baseSavedSearch, name: "Entry SWE" })).toBe("Entry SWE");
    });

    it("falls back to the query when name is null", () => {
      expect(savedSearchTitle(baseSavedSearch)).toBe("entry level software engineer");
    });
  });

  describe("savedSearchScopeLabel", () => {
    it("returns all companies for an empty slug list", () => {
      expect(savedSearchScopeLabel([], companies)).toBe("all companies");
    });

    it("formats one known company slug", () => {
      expect(savedSearchScopeLabel(["acme"], companies)).toBe("Acme Corp");
    });

    it("falls back to the slug when the company is unknown", () => {
      expect(savedSearchScopeLabel(["missing-co"], companies)).toBe("missing-co");
    });

    it("formats two company names", () => {
      expect(savedSearchScopeLabel(["acme", "globex"], companies)).toBe("Acme Corp and Globex");
    });
  });

  describe("savedSearchMatchesFormState", () => {
    it("matches when query and slugs align", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: ["acme"] },
          "software engineer",
          ["acme"],
        ),
      ).toBe(true);
    });

    it("does not match when the query differs", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: [] },
          "data engineer",
          [],
        ),
      ).toBe(false);
    });

    it("does not match when company slugs differ", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: ["acme"] },
          "software engineer",
          [],
        ),
      ).toBe(false);
    });
  });
});
