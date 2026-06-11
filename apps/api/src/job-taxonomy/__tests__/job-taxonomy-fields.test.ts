import { describe, expect, it } from "vitest";

import {
  extractJobTaxonomyFields,
  hasUsableTaxonomySourceText,
  isJobTaxonomyIncomplete,
  jobTaxonomyFieldsEqual,
} from "../job-taxonomy-fields.js";

describe("extractJobTaxonomyFields", () => {
  it("combines skill and experience extraction from job text", () => {
    const result = extractJobTaxonomyFields({
      title: "Full Stack Engineer",
      description:
        "3+ years of professional software engineering experience required. Build with TypeScript and React.",
    });

    expect(result.skills).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(result.experienceMinYears).toBe(3);
    expect(result.experienceMaxYears).toBeNull();
    expect(result.experienceConfidence).toBe("high");
    expect(result.experienceRequirementText).toContain("3+ years");
  });
});

describe("isJobTaxonomyIncomplete", () => {
  it("returns true when skills are empty", () => {
    expect(
      isJobTaxonomyIncomplete({
        title: "Engineer",
        description: null,
        skills: [],
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years",
        experienceConfidence: "high",
      }),
    ).toBe(true);
  });

  it("returns true when all experience fields are null", () => {
    expect(
      isJobTaxonomyIncomplete({
        title: "Engineer",
        description: null,
        skills: ["TypeScript"],
        experienceMinYears: null,
        experienceMaxYears: null,
        experienceRequirementText: null,
        experienceConfidence: null,
      }),
    ).toBe(true);
  });

  it("returns false when skills and experience are populated", () => {
    expect(
      isJobTaxonomyIncomplete({
        title: "Engineer",
        description: null,
        skills: ["TypeScript"],
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years",
        experienceConfidence: "high",
      }),
    ).toBe(false);
  });
});

describe("jobTaxonomyFieldsEqual", () => {
  const stored = {
    title: "Engineer",
    description: "Build with TypeScript.",
    skills: ["React", "TypeScript"],
    experienceMinYears: 3,
    experienceMaxYears: null,
    experienceRequirementText: "3+ years",
    experienceConfidence: "high",
  };

  it("returns true when stored and extracted taxonomy fields match", () => {
    expect(
      jobTaxonomyFieldsEqual(stored, {
        skills: ["React", "TypeScript"],
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years",
        experienceConfidence: "high",
      }),
    ).toBe(true);
  });

  it("returns false when skills differ", () => {
    expect(
      jobTaxonomyFieldsEqual(stored, {
        skills: ["Python"],
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years",
        experienceConfidence: "high",
      }),
    ).toBe(false);
  });

  it("returns false when experience fields differ", () => {
    expect(
      jobTaxonomyFieldsEqual(stored, {
        skills: ["React", "TypeScript"],
        experienceMinYears: 5,
        experienceMaxYears: null,
        experienceRequirementText: "5+ years",
        experienceConfidence: "high",
      }),
    ).toBe(false);
  });
});

describe("hasUsableTaxonomySourceText", () => {
  it("returns true when title is present", () => {
    expect(
      hasUsableTaxonomySourceText({
        title: "Software Engineer",
        description: null,
      }),
    ).toBe(true);
  });

  it("returns true when description is present without title text", () => {
    expect(
      hasUsableTaxonomySourceText({
        title: "   ",
        description: "Build APIs with Go.",
      }),
    ).toBe(true);
  });

  it("returns false when both title and description are empty", () => {
    expect(
      hasUsableTaxonomySourceText({
        title: "   ",
        description: "   ",
      }),
    ).toBe(false);
  });
});
