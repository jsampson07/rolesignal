import { describe, expect, it } from "vitest";

import { InvalidGreenhouseSourceInputError } from "../greenhouse-source-input.errors.js";
import { parseGreenhouseSourceInput } from "../greenhouse-source-input.js";

describe("parseGreenhouseSourceInput", () => {
  it("parses a bare board token", () => {
    expect(parseGreenhouseSourceInput("stripe")).toEqual({
      provider: "greenhouse",
      externalId: "stripe",
    });
  });

  it("trims whitespace from bare tokens", () => {
    expect(parseGreenhouseSourceInput("  exampleco  ")).toEqual({
      provider: "greenhouse",
      externalId: "exampleco",
    });
  });

  it("parses boards.greenhouse.io URLs", () => {
    expect(
      parseGreenhouseSourceInput("https://boards.greenhouse.io/stripe"),
    ).toEqual({
      provider: "greenhouse",
      externalId: "stripe",
    });
  });

  it("parses boards.greenhouse.io URLs with job paths", () => {
    expect(
      parseGreenhouseSourceInput(
        "https://boards.greenhouse.io/stripe/jobs/4012345001",
      ),
    ).toEqual({
      provider: "greenhouse",
      externalId: "stripe",
    });
  });

  it("parses boards.greenhouse.io URLs without a protocol", () => {
    expect(parseGreenhouseSourceInput("boards.greenhouse.io/stripe")).toEqual({
      provider: "greenhouse",
      externalId: "stripe",
    });
  });

  it("parses boards-api.greenhouse.io job list URLs", () => {
    expect(
      parseGreenhouseSourceInput(
        "https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=true",
      ),
    ).toEqual({
      provider: "greenhouse",
      externalId: "stripe",
    });
  });

  it("rejects empty input", () => {
    expect(() => parseGreenhouseSourceInput("   ")).toThrow(
      InvalidGreenhouseSourceInputError,
    );
    expect(() => parseGreenhouseSourceInput("   ")).toThrow(
      "Source input must not be empty",
    );
  });

  it("rejects invalid board tokens", () => {
    expect(() => parseGreenhouseSourceInput("bad token")).toThrow(
      InvalidGreenhouseSourceInputError,
    );
  });

  it("rejects unrecognized URLs", () => {
    expect(() =>
      parseGreenhouseSourceInput("https://stripe.com/careers"),
    ).toThrow(InvalidGreenhouseSourceInputError);
  });

  it("rejects Lever URLs as unsupported", () => {
    expect(() =>
      parseGreenhouseSourceInput("https://jobs.lever.co/acme"),
    ).toThrow(InvalidGreenhouseSourceInputError);

    try {
      parseGreenhouseSourceInput("https://jobs.lever.co/acme");
    } catch (error) {
      expect(error).toMatchObject({ reason: "unsupported" });
      expect((error as InvalidGreenhouseSourceInputError).message).toBe(
        "Lever sources are not supported yet",
      );
    }
  });

  it("rejects Ashby URLs with guidance to select Ashby provider", () => {
    expect(() =>
      parseGreenhouseSourceInput("https://jobs.ashbyhq.com/exampleco"),
    ).toThrow(InvalidGreenhouseSourceInputError);

    try {
      parseGreenhouseSourceInput("https://jobs.ashbyhq.com/exampleco");
    } catch (error) {
      expect(error).toMatchObject({ reason: "unsupported" });
      expect((error as InvalidGreenhouseSourceInputError).message).toBe(
        'Select Ashby as the provider to register Ashby job boards',
      );
    }
  });

  it("rejects malformed Greenhouse API URLs", () => {
    expect(() =>
      parseGreenhouseSourceInput("https://boards-api.greenhouse.io/v1/boards"),
    ).toThrow(/Greenhouse API URL must match/);
  });
});
