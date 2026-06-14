import { describe, expect, it } from "vitest";

import { parseCompanyBulkImportText } from "../parseCompanyBulkImportText.js";

describe("parseCompanyBulkImportText", () => {
  it("parses rows with an optional header", () => {
    const result = parseCompanyBulkImportText(`name,websiteUrl,careersUrl
Acme Corp,https://acme.example,https://acme.example/careers
Beta Inc,https://beta.example,`);

    expect(result).toEqual({
      ok: true,
      rows: [
        {
          name: "Acme Corp",
          websiteUrl: "https://acme.example",
          careersUrl: "https://acme.example/careers",
        },
        {
          name: "Beta Inc",
          websiteUrl: "https://beta.example",
          careersUrl: null,
        },
      ],
    });
  });

  it("supports name-only rows and skips blank lines", () => {
    const result = parseCompanyBulkImportText(`Gamma LLC

Delta Co`);

    expect(result).toEqual({
      ok: true,
      rows: [{ name: "Gamma LLC" }, { name: "Delta Co" }],
    });
  });

  it("supports quoted fields", () => {
    const result = parseCompanyBulkImportText(
      'Acme Corp,"https://acme.example","https://acme.example/jobs, careers"',
    );

    expect(result).toEqual({
      ok: true,
      rows: [
        {
          name: "Acme Corp",
          websiteUrl: "https://acme.example",
          careersUrl: "https://acme.example/jobs, careers",
        },
      ],
    });
  });

  it("returns an error when a row is missing a name", () => {
    const result = parseCompanyBulkImportText(`Acme Corp
,https://bad.example,`);

    expect(result).toEqual({
      ok: false,
      error: "Each row must include a non-empty company name",
      lineNumber: 2,
    });
  });

  it("returns an error when no rows are provided", () => {
    const result = parseCompanyBulkImportText("   \n\n");

    expect(result).toEqual({
      ok: false,
      error: "Paste at least one company row to import",
    });
  });
});
