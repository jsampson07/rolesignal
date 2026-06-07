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

  describe("parallel repeated requirement bullets", () => {
    it("treats repeated 1-year bullets as a single 1-year requirement", () => {
      const description = [
        "1 year of experience in designing and building software solutions in Ruby or Python",
        "1 year of experience in designing and building software using GraphQL or gRPC",
        "1 year of experience in designing and solving software problems using algorithms",
        "6 months of experience in designing and implementing inter-process communication",
      ].join("\n");

      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result.experienceMinYears).toBe(1);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
      expect(result.experienceRequirementText).not.toBeNull();
    });

    it("treats repeated 2-year bullets as a single 2-year requirement", () => {
      const description = [
        "2 years of experience working with Ruby, Java, Scala, or Go",
        "2 years of experience implementing industry standard design patterns",
        "2 years of experience building full-stack or backend applications at scale",
        "2 years of experience designing, building, and maintaining APIs and services",
        "2 years of experience writing unit tests and performing manual testing",
      ].join("\n");

      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result.experienceMinYears).toBe(2);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });

    it("chooses the strongest point requirement when bullets conflict", () => {
      const description = [
        "2 years of experience working with Ruby",
        "5 years of experience in distributed systems",
      ].join("\n");

      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result.experienceMinYears).toBe(5);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });

    it.each([
      {
        description: [
          "0-2 years of software development experience preferred.",
          "1 year of experience in backend services",
          "1 year of experience in API design",
        ].join(" "),
        min: 0,
        max: 2,
      },
      {
        description: [
          "1-3 years of professional engineering experience preferred.",
          "2 years of experience building platform services",
        ].join(" "),
        min: 1,
        max: 3,
      },
      {
        description: [
          "2-5 years of software engineering experience preferred.",
          "3 years of experience designing distributed systems",
        ].join(" "),
        min: 2,
        max: 5,
      },
    ] as const)(
      "prefers a containing range over repeated in-range point bullets",
      ({ description, min, max }) => {
        const result = extractExperienceRequirement({
          title: "Software Engineer",
          description,
        });

        expect(result.experienceMinYears).toBe(min);
        expect(result.experienceMaxYears).toBe(max);
        expect(result.experienceConfidence).toBe("high");
      },
    );

    it.each([
      {
        description: [
          "2-5 years of software engineering experience preferred.",
          "6 years of experience operating distributed systems",
        ].join(" "),
        min: 6,
      },
      {
        description: [
          "0-2 years of software development experience preferred.",
          "4 years of experience building production services",
        ].join(" "),
        min: 4,
      },
    ] as const)(
      "uses a stricter out-of-range point requirement instead of the range",
      ({ description, min }) => {
        const result = extractExperienceRequirement({
          title: "Software Engineer",
          description,
        });

        expect(result.experienceMinYears).toBe(min);
        expect(result.experienceMaxYears).toBeNull();
        expect(result.experienceConfidence).toBe("high");
      },
    );

    it("extracts sub-year month requirements when no year bullets are present", () => {
      const description = [
        "6 months of experience in system-level programming",
        "6 months of experience in concurrency and synchronization",
      ].join("\n");

      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result.experienceMinYears).toBe(1);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });

    it.each([
      {
        description: "1-3 years of software engineering experience required.",
        min: 1,
        max: 3,
      },
      {
        description: "1 - 3 years of software engineering experience required.",
        min: 1,
        max: 3,
      },
      {
        description: "1–3 years of software engineering experience required.",
        min: 1,
        max: 3,
      },
    ] as const)(
      "parses year ranges with hyphen variants: $description",
      ({ description, min, max }) => {
        const result = extractExperienceRequirement({
          title: "Software Engineer",
          description,
        });

        expect(result.experienceMinYears).toBe(min);
        expect(result.experienceMaxYears).toBe(max);
        expect(result.experienceConfidence).toBe("high");
      },
    );

    it("does not treat the upper bound of a parsed range as a standalone point requirement", () => {
      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description: "1-3 years of software engineering experience required.",
      });

      expect(result.experienceMinYears).toBe(1);
      expect(result.experienceMaxYears).toBe(3);
      expect(result.experienceRequirementText).toContain("1-3 years");
    });

    it.each([
      {
        description: [
          "1-3 years of professional engineering experience preferred.",
          "2 years of experience building platform services",
        ].join(" "),
        min: 1,
        max: 3,
      },
      {
        description: [
          "1 - 3 years of professional engineering experience preferred.",
          "2 years of experience building platform services",
        ].join(" "),
        min: 1,
        max: 3,
      },
      {
        description: [
          "1–3 years of professional engineering experience preferred.",
          "5 years of experience building platform services",
        ].join(" "),
        min: 5,
        max: null,
      },
    ] as const)(
      "applies range containment and stricter out-of-range points with dash variants",
      ({ description, min, max }) => {
        const result = extractExperienceRequirement({
          title: "Software Engineer",
          description,
        });

        expect(result.experienceMinYears).toBe(min);
        expect(result.experienceMaxYears).toBe(max);
        expect(result.experienceConfidence).toBe("high");
      },
    );

    it("chooses the strongest plus requirement when multiple thresholds are listed", () => {
      const result = extractExperienceRequirement({
        title: "Sales Leader",
        description: [
          "10+ years of progressive enterprise sales leadership experience within security, cloud, or infrastructure SaaS.",
          "5+ years in a senior leadership role managing distributed sales teams.",
        ].join(" "),
      });

      expect(result.experienceMinYears).toBe(10);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });

    it("keeps false-positive guards when valid repeated bullets appear later", () => {
      const description = [
        "We offer competitive pay, mental health benefits, a 401(k) plan and match,",
        "paid time off, and fitness reimbursements.",
        "1 year of experience in backend services",
        "1 year of experience in API design",
        "1 year of experience in distributed systems",
      ].join(" ");

      const result = extractExperienceRequirement({
        title: "Software Engineer",
        description,
      });

      expect(result.experienceMinYears).toBe(1);
      expect(result.experienceMaxYears).toBeNull();
      expect(result.experienceConfidence).toBe("high");
    });
  });
});
