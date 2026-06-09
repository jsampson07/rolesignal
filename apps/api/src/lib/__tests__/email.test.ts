import { describe, expect, it } from "vitest";

import { isValidEmail, normalizeEmail } from "../email.js";

describe("normalizeEmail", () => {
  it("trims whitespace and lowercases the address", () => {
    expect(normalizeEmail("  User@Example.COM  ")).toBe("user@example.com");
  });
});

describe("isValidEmail", () => {
  it("accepts a basic valid email", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
  });

  it("rejects values without an @ sign", () => {
    expect(isValidEmail("not-an-email")).toBe(false);
  });

  it("rejects values without a domain", () => {
    expect(isValidEmail("user@")).toBe(false);
  });
});
