import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/search.service.js", () => ({
  searchService: {
    search: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { searchService } from "../../services/search.service.js";
import type { SearchResponse } from "../../search/search.types.js";

const app = createApp();

const now = new Date("2026-01-01T00:00:00.000Z");

function mockSearchResult(overrides?: Partial<SearchResponse>): SearchResponse {
  return {
    query: "entry level software engineer",
    results: [
      {
        job: {
          id: "job-entry",
          companyId: "company-lumina-software",
          title: "New Grad Software Engineer",
          description: null,
          location: "Remote US",
          jobUrl: null,
          roleFamily: "software_engineering",
          seniority: "entry",
          employmentType: "full_time",
          experienceMinYears: null,
          experienceMaxYears: null,
          experienceRequirementText: null,
          experienceConfidence: null,
          skills: [],
          status: "open",
          firstSeenAt: now,
          lastSeenAt: now,
          closedAt: null,
          reopenedAt: null,
          missingRunCount: 0,
          externalJobId: null,
          companySourceId: null,
          createdAt: now,
          updatedAt: now,
          company: {
            id: "company-lumina-software",
            name: "Lumina Software",
            slug: "lumina-software",
            websiteUrl: null,
          },
        },
        score: 42,
        matchedSignals: ["query overlap: software, engineer"],
        penalties: [],
      },
    ],
    meta: { resultCount: 1 },
    ...overrides,
  };
}

describe("GET /search", () => {
  beforeEach(() => {
    vi.mocked(searchService.search).mockReset();
  });

  it("returns 400 when query is missing", async () => {
    const response = await request(app).get("/search");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "query is required" });
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 400 when query is blank", async () => {
    const response = await request(app).get("/search").query({ query: "   " });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "query is required" });
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 400 when query is an empty string", async () => {
    const response = await request(app).get("/search").query({ query: "" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "query is required" });
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 200 with query, results, and meta.resultCount for an unfiltered search", async () => {
    const payload = mockSearchResult();
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app)
      .get("/search")
      .query({ query: "entry level software engineer" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: undefined,
    });
  });

  it("returns 200 with company filter context for a filtered search", async () => {
    const payload = mockSearchResult({
      companySlugs: ["lumina-software", "harbor-analytics"],
      meta: {
        resultCount: 1,
        searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
        searchedCompanyCount: 2,
      },
    });
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      companySlugs: "lumina-software,harbor-analytics",
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
  });

  it("returns 200 with an empty result set for an unknown company slug", async () => {
    const payload: SearchResponse = {
      query: "entry level software engineer",
      companySlugs: ["unknown-company"],
      results: [],
      meta: {
        resultCount: 0,
        searchedCompanySlugs: ["unknown-company"],
        searchedCompanyCount: 1,
      },
    };
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      companySlugs: "unknown-company",
    });

    expect(response.status).toBe(200);
    expect(response.body.results).toEqual([]);
    expect(response.body.meta.resultCount).toBe(0);
  });

  it("returns 200 with an empty result set for a no-match query", async () => {
    const payload: SearchResponse = {
      query: "quantum physicist",
      results: [],
      meta: { resultCount: 0 },
    };
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app).get("/search").query({ query: "quantum physicist" });

    expect(response.status).toBe(200);
    expect(response.body.results).toEqual([]);
    expect(response.body.meta.resultCount).toBe(0);
  });

  it("returns 500 when the search service throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(searchService.search).mockRejectedValue(new Error("database unavailable"));

    const response = await request(app)
      .get("/search")
      .query({ query: "entry level software engineer" });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});
