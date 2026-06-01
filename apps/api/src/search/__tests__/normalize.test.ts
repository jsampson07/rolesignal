import { describe, expect, it } from "vitest";

import {
  buildJobSearchText,
  buildQuerySearchText,
  normalizeText,
} from "../normalize.js";
import { mockJob } from "./testHelpers.js";

describe("normalizeText", () => {
  it("lowercases, trims, and collapses whitespace", () => {
    expect(normalizeText("  Senior   Software Engineer  ")).toBe(
      "senior software engineer",
    );
  });

  it("normalizes hyphens and underscores to spaces", () => {
    expect(normalizeText("Software_Engineer-New-Grad")).toBe(
      "software engineer new grad",
    );
  });

  it("strips punctuation", () => {
    expect(normalizeText("Software Engineer, Backend (Remote)")).toBe(
      "software engineer backend remote",
    );
  });
});

describe("buildQuerySearchText", () => {
  it("normalizes a raw search query", () => {
    expect(buildQuerySearchText("  Entry Level Software Engineer  ")).toBe(
      "entry level software engineer",
    );
  });
});

describe("buildJobSearchText", () => {
  it("includes title and searchable metadata for token overlap", () => {
    const searchText = buildJobSearchText(
      mockJob({
        title: "Senior Software Engineer",
        description: "Build platform services.",
        roleFamily: "software_engineering",
        seniority: "senior",
        location: "Remote US",
      }),
    );

    expect(searchText).toContain("senior software engineer");
    expect(searchText).toContain("software engineering");
    expect(searchText).toContain("senior");
    expect(searchText).toContain("remote us");
  });
});
