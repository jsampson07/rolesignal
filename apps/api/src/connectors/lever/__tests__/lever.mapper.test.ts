import { describe, expect, it } from "vitest";

import { extractExperienceRequirement } from "../../../job-taxonomy/extract-experience-requirement.js";
import { mapLeverJob, mapLeverPostingsResponse } from "../lever.mapper.js";
import fixture from "../__fixtures__/postings-list.json" with { type: "json" };

describe("mapLeverPostingsResponse", () => {
  it("maps fixture Lever postings into NormalizedExternalJob records", () => {
    const result = mapLeverPostingsResponse(fixture);

    expect(result.jobs).toHaveLength(3);

    expect(result.jobs[0]).toEqual({
      externalJobId: "a1b2c3d4-1111-2222-3333-444455556666",
      title: "Software Engineer I",
      description: "Build reliable backend services.",
      location: "Remote, US",
      jobUrl: "https://jobs.lever.co/exampleco/a1b2c3d4-1111-2222-3333-444455556666",
      provider: "lever",
      providerUpdatedAt: null,
      employmentType: "Full-time",
    });

    expect(result.jobs[1]).toEqual({
      externalJobId: "b2c3d4e5-2222-3333-4444-555566667777",
      title: "Senior Platform Engineer",
      description: null,
      location: "New York, NY",
      jobUrl: "https://jobs.lever.co/exampleco/b2c3d4e5-2222-3333-4444-555566667777",
      provider: "lever",
      providerUpdatedAt: null,
      employmentType: "Full-time",
    });

    expect(result.jobs[2]).toEqual({
      externalJobId: "c3d4e5f6-3333-4444-5555-666677778888",
      title: "Software Engineering Intern",
      description: "Join our summer internship program.",
      location: "San Francisco, CA",
      jobUrl: "https://jobs.lever.co/exampleco/c3d4e5f6-3333-4444-5555-666677778888",
      provider: "lever",
      providerUpdatedAt: null,
      employmentType: "Internship",
    });
  });

  it("indexes raw payloads by external job id", () => {
    const result = mapLeverPostingsResponse(fixture);

    expect(Object.keys(result.rawByExternalJobId).sort()).toEqual([
      "a1b2c3d4-1111-2222-3333-444455556666",
      "b2c3d4e5-2222-3333-4444-555566667777",
      "c3d4e5f6-3333-4444-5555-666677778888",
    ]);
    expect(result.rawByExternalJobId["a1b2c3d4-1111-2222-3333-444455556666"]).toEqual(
      fixture[0],
    );
  });
});

describe("mapLeverJob", () => {
  it("normalizes missing optional fields to null", () => {
    const normalized = mapLeverJob({
      id: "posting-99",
      text: "Backend Engineer",
      applyUrl: "https://jobs.lever.co/exampleco/posting-99/apply",
    });

    expect(normalized.description).toBeNull();
    expect(normalized.location).toBeNull();
    expect(normalized.providerUpdatedAt).toBeNull();
    expect(normalized.employmentType).toBeNull();
    expect(normalized.jobUrl).toBe(
      "https://jobs.lever.co/exampleco/posting-99/apply",
    );
  });

  it("prefers descriptionPlain over HTML description", () => {
    const normalized = mapLeverJob({
      id: "posting-100",
      text: "Data Engineer",
      description: "<p>HTML body</p>",
      descriptionPlain: "Plain body",
      hostedUrl: "https://jobs.lever.co/exampleco/posting-100",
    });

    expect(normalized.description).toBe("Plain body");
  });

  it("falls back to HTML description when descriptionPlain is empty", () => {
    const normalized = mapLeverJob({
      id: "posting-101",
      text: "Data Engineer",
      description: "<p>HTML body</p>",
      descriptionPlain: "   ",
      hostedUrl: "https://jobs.lever.co/exampleco/posting-101",
    });

    expect(normalized.description).toBe("<p>HTML body</p>");
  });

  it("appends Requirements list content to the normalized description", () => {
    const intro = "We are looking for a Risk Analyst to join our fraud team.";
    const normalized = mapLeverJob({
      id: "posting-102",
      text: "Risk Analyst - New Grad",
      descriptionPlain: intro,
      lists: [
        {
          text: "Requirements",
          content:
            "<li>3+ years of analytics experience or a related technical discipline</li><li>Master of SQL and Excel</li>",
        },
      ],
      hostedUrl: "https://jobs.lever.co/exampleco/posting-102",
    });

    expect(normalized.description).toContain(intro);
    expect(normalized.description).toContain("Requirements");
    expect(normalized.description).toContain(
      "3+ years of analytics experience or a related technical discipline",
    );
    expect(normalized.description).toContain("Master of SQL and Excel");

    const experience = extractExperienceRequirement({
      title: normalized.title,
      description: normalized.description,
    });

    expect(experience.experienceMinYears).toBe(3);
    expect(experience.experienceMaxYears).toBeNull();
    expect(experience.experienceConfidence).toBe("high");
    expect(experience.experienceRequirementText).toContain(
      "3+ years of analytics experience",
    );
  });

  it("preserves labeled list sections and skips empty list content", () => {
    const normalized = mapLeverJob({
      id: "posting-103",
      text: "Risk Analyst",
      descriptionPlain: "Intro paragraph.",
      lists: [
        {
          text: "Responsibilities",
          content: "<li>Investigate fraud patterns</li>",
        },
        {
          text: "Requirements",
          content: "   ",
        },
      ],
      hostedUrl: "https://jobs.lever.co/exampleco/posting-103",
    });

    expect(normalized.description).toBe(
      "Intro paragraph.\n\nResponsibilities\nInvestigate fraud patterns",
    );
  });
});
