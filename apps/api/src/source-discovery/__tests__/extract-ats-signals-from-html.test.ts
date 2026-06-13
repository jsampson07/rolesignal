import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { extractAtsSignalsFromHtml } from "../extract-ats-signals-from-html.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "../__fixtures__");

function readFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), "utf8");
}

describe("extractAtsSignalsFromHtml", () => {
  it("extracts Greenhouse board links from href attributes", () => {
    const html = readFixture("careers-greenhouse.html");
    const signals = extractAtsSignalsFromHtml(html);

    expect(signals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          raw: "https://boards.greenhouse.io/acme",
          matchType: "href",
          confidence: 0.95,
        }),
      ]),
    );
  });

  it("extracts Lever links and iframe sources", () => {
    const html = readFixture("careers-lever.html");
    const signals = extractAtsSignalsFromHtml(html);

    expect(signals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          raw: "https://jobs.lever.co/exampleco",
          matchType: "iframe",
          confidence: 0.9,
        }),
        expect.objectContaining({
          raw: "https://jobs.lever.co/exampleco/abc-123",
          matchType: "href",
          confidence: 0.95,
        }),
      ]),
    );
  });

  it("extracts Ashby links and script sources", () => {
    const html = readFixture("careers-ashby.html");
    const signals = extractAtsSignalsFromHtml(html);

    expect(signals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          raw: "https://jobs.ashbyhq.com/startupco",
          matchType: "script",
          confidence: 0.9,
        }),
      ]),
    );
  });

  it("extracts embedded Greenhouse API URLs", () => {
    const html =
      '<script>fetch("https://boards-api.greenhouse.io/v1/boards/stripe/jobs")</script>';

    const signals = extractAtsSignalsFromHtml(html);

    expect(signals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          raw: "https://boards-api.greenhouse.io/v1/boards/stripe/jobs",
          matchType: "script",
          confidence: 0.9,
        }),
      ]),
    );
  });

  it("deduplicates identical signals", () => {
    const html =
      '<a href="https://boards.greenhouse.io/acme">A</a><a href="https://boards.greenhouse.io/acme">B</a>';

    const signals = extractAtsSignalsFromHtml(html);

    expect(signals.filter((signal) => signal.raw.includes("boards.greenhouse.io/acme"))).toHaveLength(
      1,
    );
  });
});
