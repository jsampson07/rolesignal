import { describe, expect, it } from "vitest";

import {
  formatExperienceYearsLabel,
  getExperienceCardBadge,
} from "../experienceDisplay.js";

const baseFields = {
  experienceRequirementText: "Listed requirement",
  experienceConfidence: "high" as const,
};

describe("experienceDisplay", () => {
  describe("getExperienceCardBadge", () => {
    it.each([
      { min: 10, max: null, label: "10+ yrs", variant: "senior" },
      { min: 7, max: null, label: "7+ yrs", variant: "senior" },
      { min: 1, max: 3, label: "1-3 yrs", variant: "unclear" },
    ] as const)(
      "shows accurate compact labels for min=$min max=$max",
      ({ min, max, label, variant }) => {
        const badge = getExperienceCardBadge({
          ...baseFields,
          experienceMinYears: min,
          experienceMaxYears: max,
        });

        expect(badge).toEqual({ label, variant });
      },
    );
  });

  describe("formatExperienceYearsLabel", () => {
    it.each([
      { min: 10, max: null, label: "10+ years" },
      { min: 1, max: 3, label: "1–3 years" },
    ] as const)("formats drawer labels for min=$min max=$max", ({ min, max, label }) => {
      expect(
        formatExperienceYearsLabel({
          ...baseFields,
          experienceMinYears: min,
          experienceMaxYears: max,
        }),
      ).toBe(label);
    });
  });
});
