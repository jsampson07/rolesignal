import { describe, expect, it } from "vitest";

import type { SearchQueryIntentMeta } from "../../types/search.js";
import { buildSearchIntentChips, shouldShowSearchQueryIntent } from "../searchIntentDisplay.js";

const sampleIntent: SearchQueryIntentMeta = {
  roleFamily: { value: "software_engineering", label: "Software engineering" },
  specialization: { value: "backend", label: "Backend" },
  seniority: [{ value: "entry", label: "Entry-level" }],
  requestedSkills: [{ value: "C++", label: "C++" }],
  titlePhrase: "backend engineer",
  hasTitleSpecialization: false,
};

describe("searchIntentDisplay", () => {
  describe("shouldShowSearchQueryIntent", () => {
    it("returns true when query intent metadata is present", () => {
      expect(shouldShowSearchQueryIntent(sampleIntent)).toBe(true);
    });

    it("returns false when query intent metadata is omitted", () => {
      expect(shouldShowSearchQueryIntent(undefined)).toBe(false);
    });
  });

  describe("buildSearchIntentChips", () => {
    it("orders chips as role family, specialization, seniority, then skills", () => {
      expect(buildSearchIntentChips(sampleIntent).map((chip) => chip.label)).toEqual([
        "Software engineering",
        "Backend",
        "Entry-level",
        "C++",
      ]);
    });

    it("uses the New grad seniority label when provided by the API", () => {
      expect(
        buildSearchIntentChips({
          ...sampleIntent,
          specialization: null,
          seniority: [{ value: "new_grad", label: "New grad" }],
          requestedSkills: [],
        }).map((chip) => chip.label),
      ).toEqual(["Software engineering", "New grad"]);
    });

    it("returns an empty chip list when all categories are empty", () => {
      expect(
        buildSearchIntentChips({
          roleFamily: null,
          specialization: null,
          seniority: [],
          requestedSkills: [],
          titlePhrase: null,
          hasTitleSpecialization: false,
        }),
      ).toEqual([]);
    });
  });
});
