import { describe, expect, it } from "vitest";

import { formatDiscoveryEvidence } from "../discoveryEvidenceDisplay.js";
import { formatRunDiscoverySuccessMessage } from "../formatRunDiscoverySuccessMessage.js";

describe("discoveryEvidenceDisplay", () => {
  it("summarizes known evidence fields", () => {
    const summary = formatDiscoveryEvidence({
      scanUrl: "https://acme.example/careers",
      scannedAt: "2026-06-13T12:00:00.000Z",
      matchedUrls: ["https://boards.greenhouse.io/acme"],
      matchTypes: ["href"],
    });

    expect(summary).toContain("https://acme.example/careers");
    expect(summary).toContain("https://boards.greenhouse.io/acme");
  });

  it("falls back to JSON preview for unknown shapes", () => {
    const summary = formatDiscoveryEvidence({ foo: "bar" });
    expect(summary).toContain("foo");
  });

  it("returns dash for null evidence", () => {
    expect(formatDiscoveryEvidence(null)).toBe("—");
  });
});

describe("formatRunDiscoverySuccessMessage", () => {
  it("summarizes candidate outcomes and skipped counts from the response", () => {
    const message = formatRunDiscoverySuccessMessage({
      companyId: "company_acme",
      careersUrl: "https://acme.example/careers",
      scannedAt: "2026-06-13T12:00:00.000Z",
      candidates: [
        {
          id: "disc_1",
          provider: "greenhouse",
          externalId: "acme",
          sourceUrl: "https://boards.greenhouse.io/acme",
          status: "pending",
          confidence: 0.95,
          outcome: "created",
        },
        {
          id: "disc_2",
          provider: "lever",
          externalId: "acme",
          sourceUrl: "https://jobs.lever.co/acme",
          status: "pending",
          confidence: 0.9,
          outcome: "updated",
        },
      ],
      skipped: [
        {
          provider: "ashby",
          externalId: "acme",
          reason: "already_registered",
        },
      ],
    });

    expect(message).toContain("Scan complete");
    expect(message).toContain("2 candidate(s)");
    expect(message).toContain("1 created");
    expect(message).toContain("1 updated");
    expect(message).toContain("1 skipped");
  });

  it("handles empty candidate and skipped arrays", () => {
    const message = formatRunDiscoverySuccessMessage({
      companyId: "company_acme",
      careersUrl: "https://acme.example/careers",
      scannedAt: "2026-06-13T12:00:00.000Z",
      candidates: [],
      skipped: [],
    });

    expect(message).toBe("Scan complete — no new candidates");
  });
});
