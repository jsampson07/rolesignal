import { describe, expect, it } from "vitest";

import {
  formatExperienceYearsLabel,
  getExperienceCardBadge,
  humanizeMatchSignal,
  humanizePenaltySignal,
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

  describe("humanizeMatchSignal", () => {
    it("humanizes entry title and seniority match signals for display", () => {
      expect(humanizeMatchSignal("explicit entry title: new grad")).toBe(
        "Title includes explicit entry-level hiring language.",
      );
      expect(humanizeMatchSignal("inferred entry title: backend engineer i")).toBe(
        "Title suggests an early-career engineering level.",
      );
      expect(humanizeMatchSignal("director seniority matches query")).toBe(
        "Director seniority matches your search.",
      );
    });
  });

  describe("humanizePenaltySignal", () => {
    it("does not render role-family mismatch penalties as positive alignment", () => {
      expect(humanizePenaltySignal("software engineering role family mismatches sales query")).toBe(
        "Software engineering role may not match your sales search.",
      );
      expect(humanizePenaltySignal("engineering management role family")).toBe(
        "Engineering management role may not match an individual-contributor search.",
      );
      expect(humanizePenaltySignal("role family does not match software engineering intent")).toBe(
        "Role family may not match software engineering intent.",
      );
    });

    it("humanizes common seniority and title caveats", () => {
      expect(humanizePenaltySignal("senior seniority")).toBe(
        "Seniority may not match your entry-level search.",
      );
      expect(humanizePenaltySignal("title contains senior")).toBe(
        "Title suggests a more senior role.",
      );
      expect(humanizePenaltySignal("inserted title word between query phrase tokens")).toBe(
        "Title adds extra words between your query terms.",
      );
      expect(
        humanizePenaltySignal("staff seniority is adjacent but not an exact senior match"),
      ).toBe("Staff or principal level is close, but not an exact senior match.");
    });

    it("humanizes experience penalties consistently", () => {
      expect(
        humanizePenaltySignal("experience requirement is a possible stretch for entry-level intent"),
      ).toBe("Listed experience may be a stretch for your entry-level search.");
    });
  });
});
