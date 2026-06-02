import { describe, expect, it } from "vitest";

import {
  mapGreenhouseJob,
  mapGreenhouseJobsResponse,
} from "../greenhouse.mapper.js";
import fixture from "../__fixtures__/jobs-list.json" with { type: "json" };

describe("mapGreenhouseJobsResponse", () => {
  it("maps fixture Greenhouse jobs into NormalizedExternalJob records", () => {
    const result = mapGreenhouseJobsResponse(fixture);

    expect(result.jobs).toHaveLength(3);

    expect(result.jobs[0]).toEqual({
      externalJobId: "4012345001",
      title: "Software Engineer I",
      description: "<p>Build reliable backend services.</p>",
      location: "Remote, US",
      jobUrl: "https://boards.greenhouse.io/exampleco/jobs/4012345001",
      provider: "greenhouse",
      providerUpdatedAt: "2026-01-15T18:30:00-05:00",
      employmentType: null,
    });

    expect(result.jobs[1]).toEqual({
      externalJobId: "4012345002",
      title: "Senior Platform Engineer",
      description: null,
      location: "New York, NY",
      jobUrl: "https://boards.greenhouse.io/exampleco/jobs/4012345002",
      provider: "greenhouse",
      providerUpdatedAt: "2026-01-10T09:00:00-05:00",
      employmentType: null,
    });

    expect(result.jobs[2]).toEqual({
      externalJobId: "4012345003",
      title: "Product Designer",
      description: "Lead design for core product flows.",
      location: "San Francisco, CA",
      jobUrl: "https://boards.greenhouse.io/exampleco/jobs/4012345003",
      provider: "greenhouse",
      providerUpdatedAt: "2026-01-05T12:00:00-05:00",
      employmentType: "Full-time",
    });
  });

  it("indexes raw payloads by external job id", () => {
    const result = mapGreenhouseJobsResponse(fixture);

    expect(Object.keys(result.rawByExternalJobId).sort()).toEqual([
      "4012345001",
      "4012345002",
      "4012345003",
    ]);
    expect(result.rawByExternalJobId["4012345001"]).toEqual(fixture.jobs[0]);
  });
});

describe("mapGreenhouseJob", () => {
  it("normalizes missing optional fields to null", () => {
    const normalized = mapGreenhouseJob({
      id: 99,
      title: "Backend Engineer",
      absolute_url: "https://boards.greenhouse.io/exampleco/jobs/99",
    });

    expect(normalized.description).toBeNull();
    expect(normalized.location).toBeNull();
    expect(normalized.providerUpdatedAt).toBeNull();
    expect(normalized.employmentType).toBeNull();
  });
});
