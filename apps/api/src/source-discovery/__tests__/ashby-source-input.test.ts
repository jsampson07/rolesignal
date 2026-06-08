import { describe, expect, it } from "vitest";

import { InvalidAshbySourceInputError } from "../ashby-source-input.errors.js";
import { parseAshbySourceInput } from "../ashby-source-input.js";

describe("parseAshbySourceInput", () => {
  it("parses a bare board slug", () => {
    expect(parseAshbySourceInput("exampleco")).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("trims whitespace from bare slugs", () => {
    expect(parseAshbySourceInput("  exampleco  ")).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("parses jobs.ashbyhq.com URLs", () => {
    expect(parseAshbySourceInput("https://jobs.ashbyhq.com/exampleco")).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("parses jobs.ashbyhq.com URLs with job paths", () => {
    expect(
      parseAshbySourceInput(
        "https://jobs.ashbyhq.com/exampleco/a1b2c3d4-1111-2222-3333-444455556666",
      ),
    ).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("parses jobs.ashbyhq.com URLs with application paths", () => {
    expect(
      parseAshbySourceInput(
        "https://jobs.ashbyhq.com/exampleco/a1b2c3d4-1111-2222-3333-444455556666/application",
      ),
    ).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("parses jobs.ashbyhq.com URLs without a protocol", () => {
    expect(parseAshbySourceInput("jobs.ashbyhq.com/exampleco")).toEqual({
      provider: "ashby",
      externalId: "exampleco",
    });
  });

  it("rejects empty input", () => {
    expect(() => parseAshbySourceInput("   ")).toThrow(InvalidAshbySourceInputError);
    expect(() => parseAshbySourceInput("   ")).toThrow("Source input must not be empty");
  });

  it("rejects invalid board slugs", () => {
    expect(() => parseAshbySourceInput("bad token")).toThrow(InvalidAshbySourceInputError);
  });

  it("rejects unrecognized URLs", () => {
    expect(() => parseAshbySourceInput("https://stripe.com/careers")).toThrow(
      InvalidAshbySourceInputError,
    );
  });

  it("rejects Greenhouse URLs", () => {
    expect(() =>
      parseAshbySourceInput("https://boards.greenhouse.io/stripe"),
    ).toThrow(InvalidAshbySourceInputError);
    expect(() =>
      parseAshbySourceInput("https://boards.greenhouse.io/stripe"),
    ).toThrow("Source input must be an Ashby job board slug or a jobs.ashbyhq.com URL");
  });

  it("rejects Lever URLs", () => {
    expect(() => parseAshbySourceInput("https://jobs.lever.co/acme")).toThrow(
      InvalidAshbySourceInputError,
    );
    expect(() => parseAshbySourceInput("https://jobs.lever.co/acme")).toThrow(
      "Source input must be an Ashby job board slug or a jobs.ashbyhq.com URL",
    );
  });

  it("rejects malformed Ashby URLs without a board slug", () => {
    expect(() => parseAshbySourceInput("https://jobs.ashbyhq.com/")).toThrow(
      /Ashby careers URL must include a job board slug/,
    );
  });
});
