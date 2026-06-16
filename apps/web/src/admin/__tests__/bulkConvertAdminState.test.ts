import { describe, expect, it } from "vitest";

import {
  buildRecentBulkConvertFeedback,
  createEmptyBulkConvertFeedback,
  extractRecentlyConvertedSourceIds,
  extractRecentlyConvertedSourceIdsFromFeedback,
} from "../bulkConvertAdminState.js";
import type {
  BulkConvertDiscoveryRowResult,
  DiscoveredCompanySourceResponse,
} from "../../types/source-discovery.js";

const discovery: DiscoveredCompanySourceResponse = {
  id: "disc_1",
  companyId: "company_1",
  companyName: "Orb",
  websiteUrl: null,
  careersUrl: "https://orb.example/careers",
  provider: "ashby",
  externalId: "orb",
  sourceUrl: "https://jobs.ashbyhq.com/orb",
  status: "converted",
  confidence: 0.9,
  evidence: null,
  errorMessage: null,
  convertedCompanySourceId: "src_1",
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:00:00.000Z",
};

describe("buildRecentBulkConvertFeedback", () => {
  it("maps succeeded rows into recent converted source receipts", () => {
    const results: BulkConvertDiscoveryRowResult[] = [
      {
        discoveryId: "disc_1",
        status: "succeeded",
        outcome: "created",
        discovery,
        companySource: {
          id: "src_1",
          companyId: "company_1",
          provider: "ashby",
          externalId: "orb",
          displayName: "Orb Ashby job board",
          enabled: true,
          outcome: "created",
        },
      },
      {
        discoveryId: "disc_2",
        status: "succeeded",
        outcome: "reused",
        discovery: {
          ...discovery,
          id: "disc_2",
          companyName: "Glass Health",
          provider: "lever",
          externalId: "glasshealth",
          sourceUrl: "https://jobs.lever.co/glasshealth",
        },
        companySource: {
          id: "src_2",
          companyId: "company_2",
          provider: "lever",
          externalId: "glasshealth",
          displayName: "Glass Health Lever site",
          enabled: true,
          outcome: "reused",
        },
      },
    ];

    const feedback = buildRecentBulkConvertFeedback(results);

    expect(feedback.succeeded).toEqual([
      {
        discoveryId: "disc_1",
        companyId: "company_1",
        companyName: "Orb",
        provider: "ashby",
        externalId: "orb",
        sourceUrl: "https://jobs.ashbyhq.com/orb",
        outcome: "created",
        companySourceId: "src_1",
      },
      {
        discoveryId: "disc_2",
        companyId: "company_2",
        companyName: "Glass Health",
        provider: "lever",
        externalId: "glasshealth",
        sourceUrl: "https://jobs.lever.co/glasshealth",
        outcome: "reused",
        companySourceId: "src_2",
      },
    ]);
    expect(feedback.failed).toEqual([]);
  });

  it("maps failed rows into compact failure entries", () => {
    const feedback = buildRecentBulkConvertFeedback([
      {
        discoveryId: "disc_3",
        status: "failed",
        code: "SOURCE_VERIFICATION_FAILED",
        error: "Unable to verify this Greenhouse source.",
        discovery: {
          ...discovery,
          id: "disc_3",
          companyName: "Bad Co",
          provider: "greenhouse",
        },
      },
    ]);

    expect(feedback.succeeded).toEqual([]);
    expect(feedback.failed).toEqual([
      {
        discoveryId: "disc_3",
        companyName: "Bad Co",
        provider: "greenhouse",
        externalId: "orb",
        sourceUrl: "https://jobs.ashbyhq.com/orb",
        error: "Unable to verify this Greenhouse source.",
      },
    ]);
  });

  it("falls back to company source display name or external ID when company name is missing", () => {
    const feedback = buildRecentBulkConvertFeedback([
      {
        discoveryId: "disc_4",
        status: "succeeded",
        outcome: "created",
        discovery: {
          ...discovery,
          id: "disc_4",
          companyName: null,
        },
        companySource: {
          id: "src_4",
          companyId: "company_4",
          provider: "greenhouse",
          externalId: "acme",
          displayName: "Acme Corp Greenhouse board",
          enabled: true,
          outcome: "created",
        },
      },
    ]);

    expect(feedback.succeeded[0]?.companyName).toBe("Acme Corp Greenhouse board");
  });
});

describe("extractRecentlyConvertedSourceIds", () => {
  it("returns company source IDs from succeeded bulk convert rows only", () => {
    expect(
      extractRecentlyConvertedSourceIds([
        {
          discoveryId: "disc_1",
          status: "succeeded",
          outcome: "created",
          discovery,
          companySource: {
            id: "src_1",
            companyId: "company_1",
            provider: "ashby",
            externalId: "orb",
            displayName: null,
            enabled: true,
            outcome: "created",
          },
        },
        {
          discoveryId: "disc_2",
          status: "failed",
          code: "SOURCE_VERIFICATION_FAILED",
          error: "Unable to verify source.",
          discovery,
        },
      ]),
    ).toEqual(["src_1"]);
  });
});

describe("extractRecentlyConvertedSourceIdsFromFeedback", () => {
  it("returns company source IDs from recent bulk convert feedback", () => {
    const feedback = buildRecentBulkConvertFeedback([
      {
        discoveryId: "disc_1",
        status: "succeeded",
        outcome: "created",
        discovery,
        companySource: {
          id: "src_1",
          companyId: "company_1",
          provider: "ashby",
          externalId: "orb",
          displayName: null,
          enabled: true,
          outcome: "created",
        },
      },
    ]);

    expect(extractRecentlyConvertedSourceIdsFromFeedback(feedback)).toEqual(["src_1"]);
    expect(extractRecentlyConvertedSourceIdsFromFeedback(null)).toEqual([]);
  });
});

describe("createEmptyBulkConvertFeedback", () => {
  it("includes cleared recent bulk convert feedback", () => {
    expect(createEmptyBulkConvertFeedback()).toEqual({
      summary: null,
      rowResults: {},
      requestErrorMessage: null,
      recentBulkConvertFeedback: null,
    });
  });
});
