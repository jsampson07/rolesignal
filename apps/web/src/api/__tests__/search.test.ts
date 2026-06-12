import { describe, expect, it } from "vitest";

import { appendSearchPage, buildSearchQueryParams } from "../search.js";
import type { SearchResponse } from "../../types/search.js";

function mockSearchResponse(overrides?: Partial<SearchResponse>): SearchResponse {
  return {
    query: "software engineer",
    results: [],
    meta: {
      resultCount: 0,
      totalMatches: 0,
      returnedCount: 0,
      limit: 25,
      offset: 0,
      hasMore: false,
    },
    ...overrides,
  };
}

describe("search API helpers", () => {
  describe("buildSearchQueryParams", () => {
    it("includes query and optional company slugs", () => {
      const params = buildSearchQueryParams("software engineer", ["acme", "beta"]);

      expect(params.get("query")).toBe("software engineer");
      expect(params.get("companySlugs")).toBe("acme,beta");
      expect(params.get("limit")).toBeNull();
      expect(params.get("offset")).toBeNull();
    });

    it("includes pagination params when provided", () => {
      const params = buildSearchQueryParams("software engineer", [], {
        limit: 25,
        offset: 50,
      });

      expect(params.get("limit")).toBe("25");
      expect(params.get("offset")).toBe("50");
    });
  });

  describe("appendSearchPage", () => {
    it("appends the next page without duplicate job ids", () => {
      const current = mockSearchResponse({
        results: [
          {
            job: {
              id: "job-1",
              companyId: "company-1",
              title: "Software Engineer I",
              description: null,
              location: null,
              jobUrl: null,
              roleFamily: null,
              seniority: null,
              employmentType: null,
              experienceMinYears: null,
              experienceMaxYears: null,
              experienceRequirementText: null,
              experienceConfidence: null,
              skills: [],
              status: "open",
              firstSeenAt: "2026-01-01T00:00:00.000Z",
              lastSeenAt: "2026-01-01T00:00:00.000Z",
              closedAt: null,
              reopenedAt: null,
              missingRunCount: 0,
              externalJobId: null,
              companySourceId: null,
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
              company: {
                id: "company-1",
                name: "Acme",
                slug: "acme",
                websiteUrl: null,
              },
            },
            score: 90,
            matchedSignals: [],
            penalties: [],
          },
        ],
        meta: {
          resultCount: 3,
          totalMatches: 3,
          returnedCount: 1,
          limit: 1,
          offset: 0,
          hasMore: true,
          queryIntent: {
            roleFamily: { value: "software_engineering", label: "Software engineering" },
            specialization: null,
            seniority: [],
            requestedSkills: [],
            titlePhrase: "software engineer",
            hasTitleSpecialization: false,
          },
        },
      });

      const nextPage = mockSearchResponse({
        results: [
          {
            ...current.results[0]!,
            job: { ...current.results[0]!.job, id: "job-1" },
          },
          {
            ...current.results[0]!,
            job: { ...current.results[0]!.job, id: "job-2", title: "Software Engineer II" },
          },
        ],
        meta: {
          resultCount: 3,
          totalMatches: 3,
          returnedCount: 2,
          limit: 1,
          offset: 1,
          hasMore: true,
          queryIntent: {
            roleFamily: { value: "software_engineering", label: "Software engineering" },
            specialization: null,
            seniority: [],
            requestedSkills: [],
            titlePhrase: "software engineer",
            hasTitleSpecialization: false,
          },
        },
      });

      const merged = appendSearchPage(current, nextPage);

      expect(merged.results.map((result) => result.job.id)).toEqual(["job-1", "job-2"]);
      expect(merged.meta.returnedCount).toBe(2);
      expect(merged.meta.hasMore).toBe(true);
      expect(merged.meta.queryIntent).toEqual(nextPage.meta.queryIntent);
    });
  });
});
