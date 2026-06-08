import { describe, expect, it } from "vitest";

import { InvalidLeverSourceInputError } from "../lever-source-input.errors.js";
import { parseLeverSourceInput } from "../lever-source-input.js";

describe("parseLeverSourceInput", () => {
  it("parses a bare site slug", () => {
    expect(parseLeverSourceInput("acme")).toEqual({
      provider: "lever",
      externalId: "acme",
    });
  });

  it("trims whitespace from bare slugs", () => {
    expect(parseLeverSourceInput("  exampleco  ")).toEqual({
      provider: "lever",
      externalId: "exampleco",
    });
  });

  it("parses jobs.lever.co URLs", () => {
    expect(parseLeverSourceInput("https://jobs.lever.co/acme")).toEqual({
      provider: "lever",
      externalId: "acme",
    });
  });

  it("parses jobs.lever.co URLs with job paths", () => {
    expect(
      parseLeverSourceInput(
        "https://jobs.lever.co/acme/a1b2c3d4-1111-2222-3333-444455556666",
      ),
    ).toEqual({
      provider: "lever",
      externalId: "acme",
    });
  });

  it("parses jobs.lever.co URLs without a protocol", () => {
    expect(parseLeverSourceInput("jobs.lever.co/acme")).toEqual({
      provider: "lever",
      externalId: "acme",
    });
  });

  it("rejects empty input", () => {
    expect(() => parseLeverSourceInput("   ")).toThrow(InvalidLeverSourceInputError);
    expect(() => parseLeverSourceInput("   ")).toThrow(
      "Source input must not be empty",
    );
  });

  it("rejects invalid site slugs", () => {
    expect(() => parseLeverSourceInput("bad token")).toThrow(
      InvalidLeverSourceInputError,
    );
  });

  it("rejects unrecognized URLs", () => {
    expect(() =>
      parseLeverSourceInput("https://stripe.com/careers"),
    ).toThrow(InvalidLeverSourceInputError);
  });

  it("rejects Greenhouse URLs", () => {
    expect(() =>
      parseLeverSourceInput("https://boards.greenhouse.io/stripe"),
    ).toThrow(InvalidLeverSourceInputError);
    expect(() =>
      parseLeverSourceInput("https://boards.greenhouse.io/stripe"),
    ).toThrow("Source input must be a Lever site slug or a jobs.lever.co URL");
  });

  it("rejects malformed Lever URLs without a site slug", () => {
    expect(() =>
      parseLeverSourceInput("https://jobs.lever.co/"),
    ).toThrow(/Lever careers URL must include a site slug/);
  });
});
