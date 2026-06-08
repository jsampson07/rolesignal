import { describe, expect, it } from "vitest";

import { mapAshbyJob, mapAshbyJobBoardResponse } from "../ashby.mapper.js";
import fixture from "../__fixtures__/job-board.json" with { type: "json" };

describe("mapAshbyJobBoardResponse", () => {
  it("maps fixture Ashby jobs into NormalizedExternalJob records", () => {
    const result = mapAshbyJobBoardResponse(fixture);

    expect(result.jobs).toHaveLength(3);

    expect(result.jobs[0]).toEqual({
      externalJobId: "a1b2c3d4-1111-2222-3333-444455556666",
      title: "Software Engineer I",
      description: "Build reliable backend services.",
      location: "Remote, US",
      jobUrl: "https://jobs.ashbyhq.com/exampleco/a1b2c3d4-1111-2222-3333-444455556666",
      provider: "ashby",
      providerUpdatedAt: "2026-01-15T18:30:00.000+00:00",
      employmentType: "FullTime",
    });

    expect(result.jobs[1]).toEqual({
      externalJobId: "b2c3d4e5-2222-3333-4444-555566667777",
      title: "Senior Platform Engineer",
      description: "<p>Own core infrastructure.</p>",
      location: "New York, NY",
      jobUrl: "https://jobs.ashbyhq.com/exampleco/b2c3d4e5-2222-3333-4444-555566667777",
      provider: "ashby",
      providerUpdatedAt: "2026-01-10T09:00:00.000+00:00",
      employmentType: "FullTime",
    });

    expect(result.jobs[2]).toEqual({
      externalJobId: "c3d4e5f6-3333-4444-5555-666677778888",
      title: "Software Engineering Intern",
      description: "Join our summer internship program.",
      location: "San Francisco, CA",
      jobUrl: "https://jobs.ashbyhq.com/exampleco/c3d4e5f6-3333-4444-5555-666677778888/application",
      provider: "ashby",
      providerUpdatedAt: "2026-01-05T12:00:00.000+00:00",
      employmentType: "Intern",
    });
  });

  it("indexes raw payloads by external job id", () => {
    const result = mapAshbyJobBoardResponse(fixture);

    expect(Object.keys(result.rawByExternalJobId).sort()).toEqual([
      "a1b2c3d4-1111-2222-3333-444455556666",
      "b2c3d4e5-2222-3333-4444-555566667777",
      "c3d4e5f6-3333-4444-5555-666677778888",
    ]);
    expect(result.rawByExternalJobId["a1b2c3d4-1111-2222-3333-444455556666"]).toEqual(
      fixture.jobs[0],
    );
  });

  it("maps an empty jobs array into an empty result", () => {
    const result = mapAshbyJobBoardResponse({ apiVersion: "1", jobs: [] });

    expect(result.jobs).toEqual([]);
    expect(result.rawByExternalJobId).toEqual({});
  });
});

describe("mapAshbyJob", () => {
  it("normalizes missing optional fields to null", () => {
    const normalized = mapAshbyJob({
      id: "posting-99",
      title: "Backend Engineer",
      applyUrl: "https://jobs.ashbyhq.com/exampleco/posting-99/application",
    });

    expect(normalized.description).toBeNull();
    expect(normalized.location).toBeNull();
    expect(normalized.providerUpdatedAt).toBeNull();
    expect(normalized.employmentType).toBeNull();
    expect(normalized.jobUrl).toBe(
      "https://jobs.ashbyhq.com/exampleco/posting-99/application",
    );
  });

  it("prefers descriptionPlain over HTML description", () => {
    const normalized = mapAshbyJob({
      id: "posting-100",
      title: "Data Engineer",
      descriptionHtml: "<p>HTML body</p>",
      descriptionPlain: "Plain body",
      jobUrl: "https://jobs.ashbyhq.com/exampleco/posting-100",
    });

    expect(normalized.description).toBe("Plain body");
  });

  it("falls back to HTML description when descriptionPlain is empty", () => {
    const normalized = mapAshbyJob({
      id: "posting-101",
      title: "Data Engineer",
      descriptionHtml: "<p>HTML body</p>",
      descriptionPlain: "   ",
      jobUrl: "https://jobs.ashbyhq.com/exampleco/posting-101",
    });

    expect(normalized.description).toBe("<p>HTML body</p>");
  });
});
