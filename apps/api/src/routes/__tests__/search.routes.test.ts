import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/search.service.js", () => ({
  searchService: {
    search: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { AUTH_COOKIE_NAME } from "../../lib/auth-cookie.js";
import { signAuthToken } from "../../lib/jwt.js";
import { DEFAULT_SEARCH_LIMIT } from "../../search/parseSearchPagination.js";
import { searchService } from "../../services/search.service.js";
import type { SearchResponse } from "../../search/search.types.js";

const app = createApp();

const now = new Date("2026-01-01T00:00:00.000Z");
const userId = "user_1";

function authCookie(forUserId: string = userId): string {
  return `${AUTH_COOKIE_NAME}=${signAuthToken(forUserId)}`;
}

function mockSearchMeta(overrides?: Partial<SearchResponse["meta"]>): SearchResponse["meta"] {
  return {
    resultCount: 1,
    totalMatches: 1,
    returnedCount: 1,
    limit: DEFAULT_SEARCH_LIMIT,
    offset: 0,
    hasMore: false,
    ...overrides,
  };
}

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
        matchTier: "good",
        matchCategory: "strict",
        isFallbackMatch: false,
      },
    ],
    meta: mockSearchMeta(),
    ...overrides,
  };
}

describe("GET /search", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    vi.mocked(searchService.search).mockReset();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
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

  it("passes authenticated userId to the search service", async () => {
    const payload = mockSearchResult();
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app)
      .get("/search")
      .set("Cookie", authCookie())
      .query({ query: "entry level software engineer" });

    expect(response.status).toBe(200);
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: undefined,
      pagination: { mode: "paginated", limit: DEFAULT_SEARCH_LIMIT, offset: 0 },
      userId,
    });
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
      pagination: { mode: "paginated", limit: DEFAULT_SEARCH_LIMIT, offset: 0 },
    });
  });

  it("returns 200 with company filter context for a filtered search", async () => {
    const payload = mockSearchResult({
      companySlugs: ["lumina-software", "harbor-analytics"],
      meta: mockSearchMeta({
        searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
        searchedCompanyCount: 2,
      }),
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
      pagination: { mode: "paginated", limit: DEFAULT_SEARCH_LIMIT, offset: 0 },
    });
  });

  it("passes parsed limit and offset to the search service", async () => {
    const payload = mockSearchResult({
      meta: mockSearchMeta({
        totalMatches: 40,
        resultCount: 40,
        returnedCount: 10,
        limit: 10,
        offset: 20,
        hasMore: true,
      }),
    });
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      limit: "10",
      offset: "20",
    });

    expect(response.status).toBe(200);
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: undefined,
      pagination: { mode: "paginated", limit: 10, offset: 20 },
    });
  });

  it("returns 400 for invalid limit", async () => {
    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      limit: "abc",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/positive integer/);
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 400 for non-positive limit", async () => {
    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      limit: "0",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/positive integer/);
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 400 for limit above the max", async () => {
    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      limit: "101",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/at most 100/);
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid offset", async () => {
    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      offset: "abc",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/non-negative integer/);
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns 200 with an empty result set for an unknown company slug", async () => {
    const payload: SearchResponse = {
      query: "entry level software engineer",
      companySlugs: ["unknown-company"],
      results: [],
      meta: mockSearchMeta({
        resultCount: 0,
        totalMatches: 0,
        returnedCount: 0,
        searchedCompanySlugs: ["unknown-company"],
        searchedCompanyCount: 1,
      }),
    };
    vi.mocked(searchService.search).mockResolvedValue(payload);

    const response = await request(app).get("/search").query({
      query: "entry level software engineer",
      companySlugs: "unknown-company",
    });

    expect(response.status).toBe(200);
    expect(response.body.results).toEqual([]);
    expect(response.body.meta.resultCount).toBe(0);
    expect(response.body.meta.totalMatches).toBe(0);
  });

  it("returns 200 with an empty result set for a no-match query", async () => {
    const payload: SearchResponse = {
      query: "quantum physicist",
      results: [],
      meta: mockSearchMeta({
        resultCount: 0,
        totalMatches: 0,
        returnedCount: 0,
      }),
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
