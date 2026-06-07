import { describe, expect, it } from "vitest";

import { extractExperienceRequirement } from "../extract-experience-requirement.js";

describe("extractExperienceRequirement", () => {
  describe("description numeric patterns", () => {
    it.each([
      {
        description: "0-2 years of software development experience preferred.",
        min: 0,
        max: 2,
        confidence: "high",
      },
      {
        description: "Requires 3+ years of professional experience in backend systems.",
        min: 3,
        max: null,
        confidence: "high",
      },
      {
        description: "Candidates should have at least 2 years of experience building APIs.",
        min: 2,
        max: null,
        confidence: "high",
      },
      {
        description: "Minimum of 5 years backend engineering experience required.",
        min: 5,
        max: null,
        confidence: "high",
      },
      {
        description: "No prior experience required for this role.",
        min: 0,
        max: 0,
        confidence: "high",
      },
    ] as const)(
      "extracts from description: $description",
      ({ description, min, max, confidence }) => {
        const result = extractExperienceRequirement({
          title: "Software Engineer",
          description,
        });

        expect(result.experienceMinYears).toBe(min);
        expect(result.experienceMaxYears).toBe(max);
        expect(result.experienceConfidence).toBe(confidence);
        expect(result.experienceRequirementText).not.toBeNull();
        expect(result.experienceRequirementText!.length).toBeGreaterThan(0);
        expect(result.experienceRequirementText!.length).toBeLessThanOrEqual(200);
      },
    );
  });

  describe("description entry phrases", () => {
    it.each([
      "This role is open to new graduates.",
      "We welcome recent graduate applicants.",
      "This is an entry level position on our platform team.",
    ])("extracts entry phrase from description: %s", (description) => {
      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result).toEqual({
        experienceMinYears: 0,
        experienceMaxYears: 0,
        experienceConfidence: "medium",
        experienceRequirementText: expect.any(String),
      });
    });
  });

  describe("title fallback", () => {
    it.each([
      ["New Grad Software Engineer", "new grad"],
      ["Recent Graduate Backend Engineer", "recent graduate"],
      ["Entry Level Platform Engineer", "entry level"],
    ] as const)("uses title fallback for %s", (title, phrase) => {
      const result = extractExperienceRequirement({
        title,
        description: null,
      });

      expect(result.experienceMinYears).toBe(0);
      expect(result.experienceMaxYears).toBe(0);
      expect(result.experienceConfidence).toBe("medium");
      expect(result.experienceRequirementText?.toLowerCase()).toContain(phrase);
    });

    it("prefers description extraction over title fallback", () => {
      const result = extractExperienceRequirement({
        title: "New Grad Software Engineer",
        description: "Requires 3+ years of professional software engineering experience.",
      });

      expect(result.experienceMinYears).toBe(3);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });
  });

  describe("localized false-positive guards", () => {
    it.each([
      {
        years: 1,
        requirement: "1+ years of experience in a customer-facing role",
      },
      {
        years: 2,
        requirement: "2+ years of experience in a customer-facing role",
      },
      {
        years: 3,
        requirement: "3+ years of experience in a customer-facing role",
      },
    ] as const)(
      "extracts $requirement when unrelated benefits text appears elsewhere in the description",
      ({ years, requirement }) => {
        const description = [
          "We offer competitive pay, mental health benefits, a 401(k) plan and match,",
          "paid time off, and fitness reimbursements.",
          `Qualifications: ${requirement} and strong communication skills.`,
        ].join(" ");

        const result = extractExperienceRequirement({
          title: "Associate",
          description,
        });

        expect(result.experienceMinYears).toBe(years);
        expect(result.experienceMaxYears).toBeNull();
        expect(result.experienceConfidence).toBe("high");
        expect(result.experienceRequirementText).toContain(`${years}+ years`);
      },
    );

    it("skips a rejected candidate and continues scanning for a later valid requirement", () => {
      const description = [
        "Join a team of 5 engineers with 5+ years of platform experience.",
        "Requires 1+ years of experience in a customer-facing role.",
      ].join(" ");

      const result = extractExperienceRequirement({
        title: "Associate",
        description,
      });

      expect(result.experienceMinYears).toBe(1);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
      expect(result.experienceRequirementText).toContain("1+ years");
    });
  });

  describe("false positives and ambiguous text", () => {
    it.each([
      "401k matching and great benefits.",
      "Support customers 24/7 across time zones.",
      "Our platform serves 100,000 users worldwide.",
      "Join a team of 5 engineers building payments infrastructure.",
      "This role is hybrid with 3 days per week in office.",
      "Build APIs.",
      "You will report to a Senior Engineering Manager and work with senior engineers.",
    ])("returns null experience fields for: %s", (description) => {
      expect(
        extractExperienceRequirement({
          title: "Software Engineer",
          description,
        }),
      ).toEqual({
        experienceMinYears: null,
        experienceMaxYears: null,
        experienceRequirementText: null,
        experienceConfidence: null,
      });
    });

    it("returns null when title has no entry fallback and description is empty", () => {
      expect(
        extractExperienceRequirement({
          title: "Software Engineer I",
          description: null,
        }),
      ).toEqual({
        experienceMinYears: null,
        experienceMaxYears: null,
        experienceRequirementText: null,
        experienceConfidence: null,
      });
    });
  });

  describe("requirement text shape", () => {
    it("stores only the matched phrase, not the full description", () => {
      const description =
        "About the role. Requires 3+ years of professional experience. Great benefits.";

      const result = extractExperienceRequirement({
        title: "Backend Engineer",
        description,
      });

      expect(result.experienceRequirementText).toBe("3+ years of professional experience");
      expect(result.experienceRequirementText).not.toBe(description);
    });
  });
});
