import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { scanCareersPageHtml } from "../scan-careers-page.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "../__fixtures__");

function readFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), "utf8");
}

describe("scanCareersPageHtml", () => {
  it("detects a Greenhouse candidate from a careers page", () => {
    const candidates = scanCareersPageHtml(readFixture("careers-greenhouse.html"));

    expect(candidates).toEqual([
      {
        provider: "greenhouse",
        externalId: "acme",
        sourceUrl: "https://boards.greenhouse.io/acme",
        confidence: 0.95,
        matchedUrls: ["https://boards.greenhouse.io/acme"],
        matchTypes: ["href"],
      },
    ]);
  });

  it("detects a Lever candidate and dedupes multiple hits", () => {
    const candidates = scanCareersPageHtml(readFixture("careers-lever.html"));

    expect(candidates).toEqual([
      {
        provider: "lever",
        externalId: "exampleco",
        sourceUrl: "https://jobs.lever.co/exampleco",
        confidence: 0.95,
        matchedUrls: expect.arrayContaining([
          "https://jobs.lever.co/exampleco",
          "https://jobs.lever.co/exampleco/abc-123",
        ]),
        matchTypes: expect.arrayContaining(["iframe", "href"]),
      },
    ]);
  });

  it("detects an Ashby candidate from script and link references", () => {
    const candidates = scanCareersPageHtml(readFixture("careers-ashby.html"));

    expect(candidates).toEqual([
      {
        provider: "ashby",
        externalId: "startupco",
        sourceUrl: "https://jobs.ashbyhq.com/startupco",
        confidence: 0.95,
        matchedUrls: expect.arrayContaining([
          "https://jobs.ashbyhq.com/startupco",
          "https://jobs.ashbyhq.com/startupco/job-uuid/application",
        ]),
        matchTypes: expect.arrayContaining(["script", "href"]),
      },
    ]);
  });

  it("detects multiple provider candidates on one page", () => {
    const candidates = scanCareersPageHtml(readFixture("careers-multi-provider.html"));

    expect(candidates).toEqual([
      expect.objectContaining({ provider: "ashby", externalId: "acme" }),
      expect.objectContaining({ provider: "greenhouse", externalId: "acme" }),
      expect.objectContaining({ provider: "lever", externalId: "acme" }),
    ]);
  });

  it("ignores invalid ATS tokens", () => {
    const html = '<a href="https://boards.greenhouse.io/!!!">Jobs</a>';
    const candidates = scanCareersPageHtml(html);

    expect(candidates).toEqual([]);
  });
});
