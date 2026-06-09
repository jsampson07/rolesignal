import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { isAdminEmail, parseAdminEmails } from "../admin.js";

describe("parseAdminEmails", () => {
  it("returns an empty set for empty input", () => {
    expect(parseAdminEmails("")).toEqual(new Set());
  });

  it("parses comma-separated emails with trimming and lowercasing", () => {
    expect(parseAdminEmails(" Admin@Example.com , OPS@Example.com ")).toEqual(
      new Set(["admin@example.com", "ops@example.com"]),
    );
  });

  it("ignores empty segments between commas", () => {
    expect(parseAdminEmails("admin@example.com,, ,ops@example.com")).toEqual(
      new Set(["admin@example.com", "ops@example.com"]),
    );
  });
});

describe("isAdminEmail", () => {
  const originalAdminEmails = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    process.env.ADMIN_EMAILS = "admin@example.com,ops@example.com";
  });

  afterEach(() => {
    if (originalAdminEmails === undefined) {
      delete process.env.ADMIN_EMAILS;
    } else {
      process.env.ADMIN_EMAILS = originalAdminEmails;
    }
  });

  it("returns true for allowlisted emails after normalization", () => {
    expect(isAdminEmail("  Admin@Example.COM ")).toBe(true);
    expect(isAdminEmail("ops@example.com")).toBe(true);
  });

  it("returns false for non-allowlisted emails", () => {
    expect(isAdminEmail("user@example.com")).toBe(false);
  });

  it("returns false when ADMIN_EMAILS is unset", () => {
    delete process.env.ADMIN_EMAILS;

    expect(isAdminEmail("admin@example.com")).toBe(false);
  });
});
