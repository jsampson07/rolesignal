import { describe, expect, it } from "vitest";

import { CompanyError } from "../../services/company.errors.js";
import {
  normalizeOptionalUrl,
  resolveOptionalHttpUrl,
  validateHttpUrl,
} from "../optional-company-url.js";

describe("normalizeOptionalUrl", () => {
  it("returns null for undefined, null, and blank values", () => {
    expect(normalizeOptionalUrl(undefined)).toBeNull();
    expect(normalizeOptionalUrl(null)).toBeNull();
    expect(normalizeOptionalUrl("")).toBeNull();
    expect(normalizeOptionalUrl("   ")).toBeNull();
  });

  it("returns a trimmed URL for non-empty values", () => {
    expect(normalizeOptionalUrl("  https://acme.example/careers  ")).toBe(
      "https://acme.example/careers",
    );
  });
});

describe("validateHttpUrl", () => {
  it("accepts http and https URLs", () => {
    expect(() => validateHttpUrl("https://acme.example/careers", "Careers URL")).not.toThrow();
    expect(() => validateHttpUrl("http://acme.example/careers", "Careers URL")).not.toThrow();
  });

  it("rejects invalid URLs", () => {
    expect(() => validateHttpUrl("not-a-url", "Careers URL")).toThrow(
      expect.objectContaining({
        code: "INVALID_INPUT",
        message: "Careers URL must be a valid http:// or https:// URL",
      }),
    );
  });

  it("rejects non-http(s) protocols", () => {
    expect(() => validateHttpUrl("ftp://acme.example/careers", "Careers URL")).toThrow(
      expect.objectContaining({
        code: "INVALID_INPUT",
        message: "Careers URL must use http:// or https://",
      }),
    );
  });
});

describe("resolveOptionalHttpUrl", () => {
  it("returns null without validating when the value is blank", () => {
    expect(
      resolveOptionalHttpUrl("   ", "Careers URL", { validate: true }),
    ).toBeNull();
  });

  it("returns a trimmed URL when validation passes", () => {
    expect(
      resolveOptionalHttpUrl("  https://acme.example/careers  ", "Careers URL", {
        validate: true,
      }),
    ).toBe("https://acme.example/careers");
  });

  it("skips validation when validate is false", () => {
    expect(
      resolveOptionalHttpUrl("not-a-url", "Website URL", { validate: false }),
    ).toBe("not-a-url");
  });

  it("throws CompanyError for invalid URLs when validation is enabled", () => {
    expect(() =>
      resolveOptionalHttpUrl("not-a-url", "Careers URL", { validate: true }),
    ).toThrow(CompanyError);
  });
});
