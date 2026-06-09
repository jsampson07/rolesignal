import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/saved-search.service.js", () => ({
  savedSearchService: {
    listSavedSearches: vi.fn(),
    getSavedSearch: vi.fn(),
    createSavedSearch: vi.fn(),
    updateSavedSearch: vi.fn(),
    deleteSavedSearch: vi.fn(),
    runSavedSearch: vi.fn(),
    createSavedSearchRun: vi.fn(),
    listSavedSearchRuns: vi.fn(),
    getSavedSearchRun: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { SavedSearchError } from "../../services/saved-search.errors.js";
import { savedSearchService } from "../../services/saved-search.service.js";
import type { SavedSearchResponse } from "../../types/saved-search.types.js";
import type { SearchResponse } from "../../search/search.types.js";

const app = createApp();
const now = new Date("2026-06-07T12:00:00.000Z");

function mockSavedSearchResponse(
  overrides?: Partial<SavedSearchResponse>,
): SavedSearchResponse {
  return {
    id: "saved_search_1",
    name: "Entry-level SWE",
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function mockSearchResponse(overrides?: Partial<SearchResponse>): SearchResponse {
  return {
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    results: [],
    meta: {
      resultCount: 0,
      searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
      searchedCompanyCount: 2,
    },
    ...overrides,
  };
}

describe("POST /saved-searches", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.createSavedSearch).mockReset();
  });

  it("returns 201 with the created saved search", async () => {
    const savedSearch = mockSavedSearchResponse();
    vi.mocked(savedSearchService.createSavedSearch).mockResolvedValue(savedSearch);

    const response = await request(app).post("/saved-searches").send({
      name: "Entry-level SWE",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      savedSearch: {
        ...savedSearch,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
    expect(savedSearchService.createSavedSearch).toHaveBeenCalledWith({
      name: "Entry-level SWE",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await request(app).post("/saved-searches").send({ name: "Entry-level SWE" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include a "query" string',
    });
    expect(savedSearchService.createSavedSearch).not.toHaveBeenCalled();
  });

  it("returns 400 when the service rejects invalid input", async () => {
    vi.mocked(savedSearchService.createSavedSearch).mockRejectedValue(
      new SavedSearchError("INVALID_INPUT", "Saved search query is required"),
    );

    const response = await request(app)
      .post("/saved-searches")
      .send({ query: "entry level software engineer" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Saved search query is required" });
  });
});

describe("GET /saved-searches", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.listSavedSearches).mockReset();
  });

  it("returns 200 with saved searches", async () => {
    const savedSearch = mockSavedSearchResponse();
    vi.mocked(savedSearchService.listSavedSearches).mockResolvedValue([savedSearch]);

    const response = await request(app).get("/saved-searches");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      savedSearches: [
        {
          ...savedSearch,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
    });
  });
});

describe("GET /saved-searches/:id", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.getSavedSearch).mockReset();
  });

  it("returns 200 with the saved search", async () => {
    const savedSearch = mockSavedSearchResponse();
    vi.mocked(savedSearchService.getSavedSearch).mockResolvedValue(savedSearch);

    const response = await request(app).get("/saved-searches/saved_search_1");

    expect(response.status).toBe(200);
    expect(response.body.savedSearch.id).toBe("saved_search_1");
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.getSavedSearch).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).get("/saved-searches/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});

describe("PATCH /saved-searches/:id", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.updateSavedSearch).mockReset();
  });

  it("returns 200 with the updated saved search", async () => {
    const savedSearch = mockSavedSearchResponse({ name: "Updated name" });
    vi.mocked(savedSearchService.updateSavedSearch).mockResolvedValue(savedSearch);

    const response = await request(app)
      .patch("/saved-searches/saved_search_1")
      .send({ name: "Updated name" });

    expect(response.status).toBe(200);
    expect(response.body.savedSearch.name).toBe("Updated name");
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await request(app).patch("/saved-searches/saved_search_1").send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include at least one of "name", "query", or "companySlugs"',
    });
    expect(savedSearchService.updateSavedSearch).not.toHaveBeenCalled();
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.updateSavedSearch).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app)
      .patch("/saved-searches/missing")
      .send({ query: "software engineer" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});

describe("GET /saved-searches/:id/runs", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.listSavedSearchRuns).mockReset();
  });

  it("returns 200 with saved search metadata and run summaries", async () => {
    const savedSearch = mockSavedSearchResponse();
    const runStartedAt = new Date("2026-06-08T12:00:00.000Z");
    const runFinishedAt = new Date("2026-06-08T12:00:01.000Z");

    vi.mocked(savedSearchService.listSavedSearchRuns).mockResolvedValue({
      savedSearch,
      runs: [
        {
          id: "run_1",
          savedSearchId: "saved_search_1",
          query: "entry level software engineer",
          companySlugs: ["lumina-software", "harbor-analytics"],
          status: "success",
          startedAt: runStartedAt,
          finishedAt: runFinishedAt,
          matchCount: 2,
          newMatchCount: 1,
        },
      ],
    });

    const response = await request(app).get("/saved-searches/saved_search_1/runs");

    expect(response.status).toBe(200);
    expect(response.body.savedSearch.id).toBe("saved_search_1");
    expect(response.body.runs).toHaveLength(1);
    expect(response.body.runs[0]).toEqual({
      id: "run_1",
      savedSearchId: "saved_search_1",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
      status: "success",
      startedAt: runStartedAt.toISOString(),
      finishedAt: runFinishedAt.toISOString(),
      matchCount: 2,
      newMatchCount: 1,
    });
    expect(response.body.runs[0]).not.toHaveProperty("matches");
    expect(savedSearchService.listSavedSearchRuns).toHaveBeenCalledWith("saved_search_1");
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.listSavedSearchRuns).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).get("/saved-searches/missing/runs");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});

describe("GET /saved-searches/:id/runs/:runId", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.getSavedSearchRun).mockReset();
  });

  it("returns 200 with saved search metadata, run metadata, and match metadata", async () => {
    const savedSearch = mockSavedSearchResponse();
    const runStartedAt = new Date("2026-06-08T12:00:00.000Z");
    const runFinishedAt = new Date("2026-06-08T12:00:01.000Z");

    vi.mocked(savedSearchService.getSavedSearchRun).mockResolvedValue({
      savedSearch,
      run: {
        id: "run_1",
        savedSearchId: "saved_search_1",
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
        status: "success",
        startedAt: runStartedAt,
        finishedAt: runFinishedAt,
        matchCount: 2,
        newMatchCount: 1,
      },
      matches: [
        {
          jobId: "job_1",
          rank: 1,
          score: 90,
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
        {
          jobId: "job_2",
          rank: 2,
          score: 80,
          isNewMatch: false,
          matchedSignals: ["software engineer title"],
          penalties: [],
        },
      ],
    });

    const response = await request(app).get("/saved-searches/saved_search_1/runs/run_1");

    expect(response.status).toBe(200);
    expect(response.body.savedSearch.id).toBe("saved_search_1");
    expect(response.body.run.id).toBe("run_1");
    expect(response.body.matches).toHaveLength(2);
    expect(response.body.matches[0]).toEqual({
      jobId: "job_1",
      rank: 1,
      score: 90,
      isNewMatch: true,
      matchedSignals: ["entry-level title"],
      penalties: [],
    });
    expect(response.body.matches[0]).not.toHaveProperty("job");
    expect(savedSearchService.getSavedSearchRun).toHaveBeenCalledWith("saved_search_1", "run_1");
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.getSavedSearchRun).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).get("/saved-searches/missing/runs/run_1");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });

  it("returns 404 when the run does not exist", async () => {
    vi.mocked(savedSearchService.getSavedSearchRun).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search run "missing" was not found'),
    );

    const response = await request(app).get("/saved-searches/saved_search_1/runs/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search run "missing" was not found' });
  });

  it("returns 404 when the run belongs to a different saved search", async () => {
    vi.mocked(savedSearchService.getSavedSearchRun).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search run "run_1" was not found'),
    );

    const response = await request(app).get("/saved-searches/saved_search_1/runs/run_1");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search run "run_1" was not found' });
  });
});

describe("POST /saved-searches/:id/runs", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.createSavedSearchRun).mockReset();
  });

  it("returns 201 with saved search, run, search, and match metadata", async () => {
    const savedSearch = mockSavedSearchResponse();
    const search = mockSearchResponse({
      results: [
        {
          job: {
            id: "job_1",
            companyId: "company_1",
            title: "Software Engineer I",
            description: null,
            location: null,
            jobUrl: null,
            roleFamily: "software-engineering",
            seniority: "entry",
            employmentType: null,
            experienceMinYears: null,
            experienceMaxYears: null,
            experienceRequirementText: null,
            experienceConfidence: null,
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
              id: "company_1",
              name: "Lumina Software",
              slug: "lumina-software",
              websiteUrl: null,
            },
          },
          score: 90,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
      ],
      meta: {
        resultCount: 1,
        searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
        searchedCompanyCount: 2,
      },
    });
    const runStartedAt = new Date("2026-06-08T12:00:00.000Z");
    const runFinishedAt = new Date("2026-06-08T12:00:01.000Z");

    vi.mocked(savedSearchService.createSavedSearchRun).mockResolvedValue({
      savedSearch,
      run: {
        id: "run_1",
        savedSearchId: "saved_search_1",
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
        status: "success",
        startedAt: runStartedAt,
        finishedAt: runFinishedAt,
        matchCount: 1,
        newMatchCount: 1,
      },
      search,
      matches: [
        {
          jobId: "job_1",
          rank: 1,
          score: 90,
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
      ],
      newMatchJobIds: ["job_1"],
    });

    const response = await request(app).post("/saved-searches/saved_search_1/runs");

    expect(response.status).toBe(201);
    expect(response.body.savedSearch.id).toBe("saved_search_1");
    expect(response.body.run.id).toBe("run_1");
    expect(response.body.run.query).toBe("entry level software engineer");
    expect(response.body.matches).toHaveLength(1);
    expect(response.body.newMatchJobIds).toEqual(["job_1"]);
    expect(savedSearchService.createSavedSearchRun).toHaveBeenCalledWith("saved_search_1");
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.createSavedSearchRun).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).post("/saved-searches/missing/runs");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});

describe("POST /saved-searches/:id/run", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.runSavedSearch).mockReset();
  });

  it("returns 200 with saved search metadata and search results", async () => {
    const savedSearch = mockSavedSearchResponse();
    const search = mockSearchResponse();
    vi.mocked(savedSearchService.runSavedSearch).mockResolvedValue({ savedSearch, search });

    const response = await request(app).post("/saved-searches/saved_search_1/run");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      savedSearch: {
        ...savedSearch,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      search,
    });
    expect(savedSearchService.runSavedSearch).toHaveBeenCalledWith("saved_search_1");
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.runSavedSearch).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).post("/saved-searches/missing/run");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});

describe("DELETE /saved-searches/:id", () => {
  beforeEach(() => {
    vi.mocked(savedSearchService.deleteSavedSearch).mockReset();
  });

  it("returns 204 when deletion succeeds", async () => {
    vi.mocked(savedSearchService.deleteSavedSearch).mockResolvedValue(undefined);

    const response = await request(app).delete("/saved-searches/saved_search_1");

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
  });

  it("returns 404 when the saved search does not exist", async () => {
    vi.mocked(savedSearchService.deleteSavedSearch).mockRejectedValue(
      new SavedSearchError("NOT_FOUND", 'Saved search "missing" was not found'),
    );

    const response = await request(app).delete("/saved-searches/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Saved search "missing" was not found' });
  });
});
