import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/saved-search.repository.js", () => ({
  savedSearchRepository: {
    findAllByUserId: vi.fn(),
    findAllByUserIdWithLatestRun: vi.fn(),
    findByIdForUser: vi.fn(),
    findByIdForUserWithLatestRun: vi.fn(),
    findByIdForScheduledCheck: vi.fn(),
    findAllForScheduledChecks: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    setLastAcknowledgedRunId: vi.fn(),
    setLastViewedNewMatchesRunId: vi.fn(),
    setManualCheckAlertState: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../search.service.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../search.service.js")>();
  return {
    ...actual,
    searchService: {
      search: vi.fn(),
    },
  };
});

vi.mock("../../repositories/saved-search-run.repository.js", () => ({
  savedSearchRunRepository: {
    findPreviouslyMatchedJobIds: vi.fn(),
    createSuccessfulRunWithMatches: vi.fn(),
    findBySavedSearchId: vi.fn(),
    findByIdWithMatches: vi.fn(),
  },
}));

import { savedSearchRepository } from "../../repositories/saved-search.repository.js";
import { savedSearchRunRepository } from "../../repositories/saved-search-run.repository.js";
import { SavedSearchError } from "../saved-search.errors.js";
import { DEFAULT_SEARCH_LIMIT } from "../../search/parseSearchPagination.js";
import { savedSearchService } from "../saved-search.service.js";
import { searchService } from "../search.service.js";

const now = new Date("2026-06-07T12:00:00.000Z");
const userId = "user_1";

const savedSearchRecord = {
  id: "saved_search_1",
  userId,
  name: "Entry-level SWE",
  query: "entry level software engineer",
  companySlugs: ["lumina-software", "harbor-analytics"],
  lastAcknowledgedRunId: null as string | null,
  lastViewedNewMatchesRunId: null as string | null,
  createdAt: now,
  updatedAt: now,
};

function publicSavedSearchResponse(record: typeof savedSearchRecord) {
  return {
    id: record.id,
    name: record.name,
    query: record.query,
    companySlugs: record.companySlugs,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

const savedSearchResponse = publicSavedSearchResponse(savedSearchRecord);

describe("savedSearchService.createSavedSearch", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.create).mockReset();
  });

  it("creates a saved search with trimmed query and normalized company slugs", async () => {
    vi.mocked(savedSearchRepository.create).mockResolvedValue(savedSearchRecord);

    const result = await savedSearchService.createSavedSearch(userId, {
      name: " Entry-level SWE ",
      query: " entry level software engineer ",
      companySlugs: [" Lumina-Software ", "lumina-software", "Harbor_Analytics"],
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
      userId,
      name: "Entry-level SWE",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
    expect(result).toEqual(savedSearchResponse);
  });

  it("stores null name and empty companySlugs when omitted", async () => {
    vi.mocked(savedSearchRepository.create).mockResolvedValue({
      ...savedSearchRecord,
      name: null,
      companySlugs: [],
    });

    await savedSearchService.createSavedSearch(userId, {
      query: "entry level software engineer",
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
      userId,
      name: null,
      query: "entry level software engineer",
      companySlugs: [],
    });
  });

  it("stores null when name is blank after trimming", async () => {
    vi.mocked(savedSearchRepository.create).mockResolvedValue({
      ...savedSearchRecord,
      name: null,
    });

    await savedSearchService.createSavedSearch(userId, {
      name: "   ",
      query: "entry level software engineer",
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
      userId,
      name: null,
      query: "entry level software engineer",
      companySlugs: [],
    });
  });

  it("throws when query is empty", async () => {
    await expect(
      savedSearchService.createSavedSearch(userId, { query: "   " }),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(savedSearchRepository.create).not.toHaveBeenCalled();
  });

  it("throws when a company slug has invalid format", async () => {
    await expect(
      savedSearchService.createSavedSearch(userId, {
        query: "entry level software engineer",
        companySlugs: ["###"],
      }),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(savedSearchRepository.create).not.toHaveBeenCalled();
  });
});

describe("savedSearchService.updateSavedSearch", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRepository.update).mockReset();
  });

  it("updates only provided fields", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.update).mockResolvedValue({
      ...savedSearchRecord,
      name: "Updated name",
    });

    const result = await savedSearchService.updateSavedSearch("saved_search_1", userId, {
      name: " Updated name ",
    });

    expect(savedSearchRepository.update).toHaveBeenCalledWith("saved_search_1", {
      name: "Updated name",
    });
    expect(result.name).toBe("Updated name");
  });

  it("replaces companySlugs with an empty array when provided", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.update).mockResolvedValue({
      ...savedSearchRecord,
      companySlugs: [],
    });

    await savedSearchService.updateSavedSearch("saved_search_1", userId, {
      companySlugs: [],
    });

    expect(savedSearchRepository.update).toHaveBeenCalledWith("saved_search_1", {
      companySlugs: [],
      lastAcknowledgedRunId: null,
      lastViewedNewMatchesRunId: null,
    });
  });

  it("clears alert pointers when criteria change", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue({
      ...savedSearchRecord,
      lastAcknowledgedRunId: "run_1",
      lastViewedNewMatchesRunId: "run_1",
    });
    vi.mocked(savedSearchRepository.update).mockResolvedValue({
      ...savedSearchRecord,
      query: "backend engineer",
      lastAcknowledgedRunId: null,
      lastViewedNewMatchesRunId: null,
    });

    await savedSearchService.updateSavedSearch("saved_search_1", userId, {
      query: "backend engineer",
    });

    expect(savedSearchRepository.update).toHaveBeenCalledWith("saved_search_1", {
      query: "backend engineer",
      lastAcknowledgedRunId: null,
      lastViewedNewMatchesRunId: null,
    });
  });

  it("throws when no updatable fields are provided", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);

    await expect(
      savedSearchService.updateSavedSearch("saved_search_1", userId, {}),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(savedSearchRepository.update).not.toHaveBeenCalled();
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.updateSavedSearch("missing", userId, { query: "software engineer" }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof SavedSearchError && error.code === "NOT_FOUND",
    );
  });
});

describe("savedSearchService.deleteSavedSearch", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRepository.delete).mockReset();
  });

  it("deletes an existing saved search", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.delete).mockResolvedValue(savedSearchRecord);

    await savedSearchService.deleteSavedSearch("saved_search_1", userId);

    expect(savedSearchRepository.delete).toHaveBeenCalledWith("saved_search_1");
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(savedSearchService.deleteSavedSearch("missing", userId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRepository.delete).not.toHaveBeenCalled();
  });
});

function buildFullSearchMeta(
  totalMatches: number,
  extra: Record<string, unknown> = {},
) {
  return {
    resultCount: totalMatches,
    totalMatches,
    returnedCount: totalMatches,
    limit: totalMatches,
    offset: 0,
    hasMore: false,
    ...extra,
  };
}

function buildFirstPageSearchMeta(
  totalMatches: number,
  returnedCount: number,
  extra: Record<string, unknown> = {},
) {
  return {
    resultCount: totalMatches,
    totalMatches,
    returnedCount,
    limit: DEFAULT_SEARCH_LIMIT,
    offset: 0,
    hasMore: returnedCount < totalMatches,
    ...extra,
  };
}

describe("savedSearchService.runSavedSearch", () => {
  const mockSearchResponse = {
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    results: [],
    meta: buildFullSearchMeta(0, {
      searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
      searchedCompanyCount: 2,
    }),
  };

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(searchService.search).mockReset();
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockReset();
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockReset();
  });

  it("loads the saved search and returns search results for scoped company slugs", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponse);

    const result = await savedSearchService.runSavedSearch("saved_search_1", userId);

    expect(savedSearchRepository.findByIdForUser).toHaveBeenCalledWith("saved_search_1", userId);
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
      pagination: { mode: "all" },
      userId,
    });
    expect(result).toEqual({
      savedSearch: savedSearchResponse,
      search: {
        ...mockSearchResponse,
        meta: buildFirstPageSearchMeta(0, 0, {
          searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
          searchedCompanyCount: 2,
        }),
      },
    });
  });

  it("passes empty companySlugs for all-company saved searches", async () => {
    const allCompaniesRecord = {
      ...savedSearchRecord,
      companySlugs: [],
    };
    const allCompaniesSearchResponse = {
      query: "entry level software engineer",
      results: [],
      meta: buildFullSearchMeta(0),
    };

    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(allCompaniesRecord);
    vi.mocked(searchService.search).mockResolvedValue(allCompaniesSearchResponse);

    const result = await savedSearchService.runSavedSearch("saved_search_1", userId);

    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: undefined,
      pagination: { mode: "all" },
      userId,
    });
    expect(result).toEqual({
      savedSearch: publicSavedSearchResponse(allCompaniesRecord),
      search: {
        ...allCompaniesSearchResponse,
        meta: buildFirstPageSearchMeta(0, 0),
      },
    });
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(savedSearchService.runSavedSearch("missing", userId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("does not persist saved-search runs or matches", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponse);

    await savedSearchService.runSavedSearch("saved_search_1", userId);

    expect(savedSearchRunRepository.findPreviouslyMatchedJobIds).not.toHaveBeenCalled();
    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).not.toHaveBeenCalled();
  });
});

function buildSearchResult(jobId: string, score: number) {
  return {
    job: {
      id: jobId,
      companyId: "company_1",
      title: "Software Engineer",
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
        id: "company_1",
        name: "Lumina Software",
        slug: "lumina-software",
        websiteUrl: null,
      },
    },
    score,
    matchedSignals: ["entry-level title"],
    penalties: [],
    matchTier: "strong" as const,
    matchCategory: "strict" as const,
    isFallbackMatch: false,
  };
}

describe("savedSearchService.createSavedSearchRun", () => {
  const mockSearchResponseWithResults = {
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    results: [buildSearchResult("job_1", 90), buildSearchResult("job_2", 80)],
    meta: buildFullSearchMeta(2, {
      searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
      searchedCompanyCount: 2,
    }),
  };

  const createdRun = {
    id: "run_1",
    savedSearchId: "saved_search_1",
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    status: "success",
    startedAt: now,
    finishedAt: new Date("2026-06-08T12:00:01.000Z"),
    matchCount: 2,
    newMatchCount: 2,
    errorMessage: null,
    matches: [
      {
        id: "match_1",
        savedSearchRunId: "run_1",
        jobId: "job_1",
        rank: 1,
        score: 90,
        isNewMatch: true,
        matchedSignals: ["entry-level title"],
        penalties: [],
      },
      {
        id: "match_2",
        savedSearchRunId: "run_1",
        jobId: "job_2",
        rank: 2,
        score: 80,
        isNewMatch: true,
        matchedSignals: ["entry-level title"],
        penalties: [],
      },
    ],
  };

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockReset();
    vi.mocked(savedSearchRepository.setManualCheckAlertState).mockReset();
    vi.mocked(searchService.search).mockReset();
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockReset();
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockReset();
  });

  it("enforces ownership before delegating to persistent check logic", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponseWithResults);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue(
      createdRun,
    );

    await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(savedSearchRepository.findByIdForUser).toHaveBeenCalledWith("saved_search_1", userId);
    expect(savedSearchRepository.findByIdForScheduledCheck).toHaveBeenCalledWith("saved_search_1");
  });

  it("persists a run with criteria snapshot and marks all first-run matches as new", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponseWithResults);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue(
      createdRun,
    );

    const result = await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(savedSearchRunRepository.findPreviouslyMatchedJobIds).toHaveBeenCalledWith(
      "saved_search_1",
      {
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
      },
    );
    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).toHaveBeenCalledWith({
      savedSearchId: "saved_search_1",
      criteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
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
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
      ],
    });
    expect(result.run.query).toBe("entry level software engineer");
    expect(result.run.companySlugs).toEqual(["lumina-software", "harbor-analytics"]);
    expect(result.matches.every((match) => match.isNewMatch)).toBe(true);
    expect(result.newMatchJobIds).toEqual(["job_1", "job_2"]);
    expect(result.search).toEqual({
      ...mockSearchResponseWithResults,
      meta: buildFirstPageSearchMeta(2, 2, {
        searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
        searchedCompanyCount: 2,
      }),
    });
    expect(savedSearchRepository.setManualCheckAlertState).toHaveBeenCalledWith(
      "saved_search_1",
      "run_1",
    );
  });

  it("marks repeated jobs as not new on a second run with the same criteria", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponseWithResults);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([
      "job_1",
      "job_2",
    ]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue({
      ...createdRun,
      newMatchCount: 0,
      matches: createdRun.matches.map((match) => ({ ...match, isNewMatch: false })),
    });

    const result = await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).toHaveBeenCalledWith({
      savedSearchId: "saved_search_1",
      criteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
      },
      matches: [
        expect.objectContaining({ jobId: "job_1", isNewMatch: false }),
        expect.objectContaining({ jobId: "job_2", isNewMatch: false }),
      ],
    });
    expect(result.matches.every((match) => !match.isNewMatch)).toBe(true);
    expect(result.newMatchJobIds).toEqual([]);
  });

  it("marks only never-before-seen jobs as new when criteria match partially overlaps prior runs", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponseWithResults);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue(["job_1"]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue({
      ...createdRun,
      newMatchCount: 1,
      matches: [
        { ...createdRun.matches[0], isNewMatch: false },
        { ...createdRun.matches[1], isNewMatch: true },
      ],
    });

    const result = await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).toHaveBeenCalledWith({
      savedSearchId: "saved_search_1",
      criteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
      },
      matches: [
        expect.objectContaining({ jobId: "job_1", isNewMatch: false }),
        expect.objectContaining({ jobId: "job_2", isNewMatch: true }),
      ],
    });
    expect(result.newMatchJobIds).toEqual(["job_2"]);
  });

  it("does not suppress new matches when saved search criteria changed since prior runs", async () => {
    const updatedSavedSearch = {
      ...savedSearchRecord,
      query: "senior software engineer",
      companySlugs: ["lumina-software"],
    };
    const updatedSearchResponse = {
      query: "senior software engineer",
      companySlugs: ["lumina-software"],
      results: [buildSearchResult("job_3", 95)],
      meta: buildFullSearchMeta(1, {
        searchedCompanySlugs: ["lumina-software"],
        searchedCompanyCount: 1,
      }),
    };

    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(updatedSavedSearch);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(updatedSavedSearch);
    vi.mocked(searchService.search).mockResolvedValue(updatedSearchResponse);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue({
      ...createdRun,
      query: "senior software engineer",
      companySlugs: ["lumina-software"],
      matchCount: 1,
      newMatchCount: 1,
      matches: [
        {
          id: "match_3",
          savedSearchRunId: "run_2",
          jobId: "job_3",
          rank: 1,
          score: 95,
          isNewMatch: true,
          matchedSignals: ["entry-level title"],
          penalties: [],
        },
      ],
    });

    const result = await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(savedSearchRunRepository.findPreviouslyMatchedJobIds).toHaveBeenCalledWith(
      "saved_search_1",
      {
        query: "senior software engineer",
        companySlugs: ["lumina-software"],
      },
    );
    expect(result.run.query).toBe("senior software engineer");
    expect(result.run.companySlugs).toEqual(["lumina-software"]);
    expect(result.newMatchJobIds).toEqual(["job_3"]);
  });

  it("persists all ranked matches while returning only the first page in the embedded search", async () => {
    const fullResults = Array.from({ length: 30 }, (_, index) =>
      buildSearchResult(`job_${index + 1}`, 100 - index),
    );
    const largeSearchResponse = {
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
      results: fullResults,
      meta: buildFullSearchMeta(30, {
        searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
        searchedCompanyCount: 2,
      }),
    };

    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(largeSearchResponse);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue({
      ...createdRun,
      matchCount: 30,
      newMatchCount: 30,
      matches: fullResults.map((result, index) => ({
        id: `match_${index + 1}`,
        savedSearchRunId: "run_1",
        jobId: result.job.id,
        rank: index + 1,
        score: result.score,
        isNewMatch: true,
        matchedSignals: result.matchedSignals,
        penalties: result.penalties,
      })),
    });

    const result = await savedSearchService.createSavedSearchRun("saved_search_1", userId);

    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
      pagination: { mode: "all" },
      userId,
    });

    const persistedMatches =
      vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mock.calls[0]?.[0]
        ?.matches ?? [];
    expect(persistedMatches).toHaveLength(30);
    expect(persistedMatches[0]).toMatchObject({ jobId: "job_1", rank: 1 });
    expect(persistedMatches[29]).toMatchObject({ jobId: "job_30", rank: 30 });

    expect(result.search.results).toHaveLength(DEFAULT_SEARCH_LIMIT);
    expect(result.search.meta.totalMatches).toBe(30);
    expect(result.search.meta.resultCount).toBe(30);
    expect(result.search.meta.returnedCount).toBe(DEFAULT_SEARCH_LIMIT);
    expect(result.search.meta.hasMore).toBe(true);
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(savedSearchService.createSavedSearchRun("missing", userId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(searchService.search).not.toHaveBeenCalled();
    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).not.toHaveBeenCalled();
  });
});

describe("savedSearchService.listSavedSearches", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findAllByUserIdWithLatestRun).mockReset();
  });

  it("returns saved searches with check status from the latest run", async () => {
    vi.mocked(savedSearchRepository.findAllByUserIdWithLatestRun).mockResolvedValue([
      {
        ...savedSearchRecord,
        runs: [
          {
            id: "run_1",
            query: "entry level software engineer",
            companySlugs: ["lumina-software", "harbor-analytics"],
            status: "success",
            startedAt: new Date("2026-06-08T10:00:00.000Z"),
            finishedAt: new Date("2026-06-08T10:00:01.000Z"),
            matchCount: 12,
            newMatchCount: 3,
          },
        ],
      },
    ] as Awaited<ReturnType<typeof savedSearchRepository.findAllByUserIdWithLatestRun>>);

    const result = await savedSearchService.listSavedSearches(userId);

    expect(result).toHaveLength(1);
    expect(result[0]?.checkStatus).toMatchObject({
      kind: "summary",
      unseenNewMatchCount: 3,
      latestRunNewMatchCount: 3,
      cardNewMatchCount: 3,
      latestRunId: "run_1",
      criteriaStale: false,
    });
  });
});

describe("savedSearchService.viewSavedSearchNewMatches", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUserWithLatestRun).mockReset();
    vi.mocked(savedSearchRepository.setLastViewedNewMatchesRunId).mockReset();
  });

  it("marks the latest successful run as viewed and clears card count", async () => {
    vi.mocked(savedSearchRepository.findByIdForUserWithLatestRun).mockResolvedValue({
      ...savedSearchRecord,
      runs: [
        {
          id: "run_1",
          query: "entry level software engineer",
          companySlugs: ["lumina-software", "harbor-analytics"],
          status: "success",
          startedAt: new Date("2026-06-08T10:00:00.000Z"),
          finishedAt: new Date("2026-06-08T10:00:01.000Z"),
          matchCount: 12,
          newMatchCount: 3,
        },
      ],
    } as Awaited<ReturnType<typeof savedSearchRepository.findByIdForUserWithLatestRun>>);
    vi.mocked(savedSearchRepository.setLastViewedNewMatchesRunId).mockResolvedValue({
      ...savedSearchRecord,
      lastViewedNewMatchesRunId: "run_1",
    });

    const result = await savedSearchService.viewSavedSearchNewMatches("saved_search_1", userId);

    expect(savedSearchRepository.setLastViewedNewMatchesRunId).toHaveBeenCalledWith(
      "saved_search_1",
      "run_1",
    );
    expect(result.checkStatus).toMatchObject({
      kind: "summary",
      latestRunNewMatchCount: 3,
      cardNewMatchCount: 0,
    });
  });
});

describe("savedSearchService.acknowledgeSavedSearchAlerts", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUserWithLatestRun).mockReset();
    vi.mocked(savedSearchRepository.setLastAcknowledgedRunId).mockReset();
    vi.mocked(savedSearchRepository.setLastViewedNewMatchesRunId).mockReset();
  });

  it("acknowledges the latest successful run without marking it viewed", async () => {
    vi.mocked(savedSearchRepository.findByIdForUserWithLatestRun).mockResolvedValue({
      ...savedSearchRecord,
      runs: [
        {
          id: "run_1",
          query: "entry level software engineer",
          companySlugs: ["lumina-software", "harbor-analytics"],
          status: "success",
          startedAt: new Date("2026-06-08T10:00:00.000Z"),
          finishedAt: new Date("2026-06-08T10:00:01.000Z"),
          matchCount: 12,
          newMatchCount: 3,
        },
      ],
    } as Awaited<ReturnType<typeof savedSearchRepository.findByIdForUserWithLatestRun>>);
    vi.mocked(savedSearchRepository.setLastAcknowledgedRunId).mockResolvedValue({
      ...savedSearchRecord,
      lastAcknowledgedRunId: "run_1",
    });

    const result = await savedSearchService.acknowledgeSavedSearchAlerts(
      "saved_search_1",
      userId,
    );

    expect(savedSearchRepository.setLastAcknowledgedRunId).toHaveBeenCalledWith(
      "saved_search_1",
      "run_1",
    );
    expect(savedSearchRepository.setLastViewedNewMatchesRunId).not.toHaveBeenCalled();
    expect(result.checkStatus).toMatchObject({
      kind: "summary",
      unseenNewMatchCount: 0,
      latestRunNewMatchCount: 3,
      cardNewMatchCount: 3,
      latestRunId: "run_1",
    });
  });
});

describe("savedSearchService.runPersistentSavedSearchCheck", () => {
  const mockSearchResponseWithResults = {
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    results: [buildSearchResult("job_1", 90)],
    meta: buildFullSearchMeta(1, {
      searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
      searchedCompanyCount: 2,
    }),
  };

  const createdRun = {
    id: "run_scheduled_1",
    savedSearchId: "saved_search_1",
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    status: "success",
    startedAt: now,
    finishedAt: new Date("2026-06-08T12:00:01.000Z"),
    matchCount: 1,
    newMatchCount: 1,
    errorMessage: null,
    matches: [
      {
        id: "match_1",
        savedSearchRunId: "run_scheduled_1",
        jobId: "job_1",
        rank: 1,
        score: 90,
        isNewMatch: true,
        matchedSignals: ["entry-level title"],
        penalties: [],
      },
    ],
  };

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockReset();
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(searchService.search).mockReset();
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockReset();
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockReset();
  });

  it("persists a run without requiring user ownership lookup", async () => {
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponseWithResults);
    vi.mocked(savedSearchRunRepository.findPreviouslyMatchedJobIds).mockResolvedValue([]);
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockResolvedValue(
      createdRun,
    );

    const result = await savedSearchService.runPersistentSavedSearchCheck("saved_search_1");

    expect(savedSearchRepository.findByIdForUser).not.toHaveBeenCalled();
    expect(savedSearchRepository.findByIdForScheduledCheck).toHaveBeenCalledWith("saved_search_1");
    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).toHaveBeenCalledOnce();
    expect(result.run.id).toBe("run_scheduled_1");
    expect(result.newMatchJobIds).toEqual(["job_1"]);
  });

  it("throws when the saved search is missing or not user-owned", async () => {
    vi.mocked(savedSearchRepository.findByIdForScheduledCheck).mockResolvedValue(null);

    await expect(
      savedSearchService.runPersistentSavedSearchCheck("missing"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(searchService.search).not.toHaveBeenCalled();
    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).not.toHaveBeenCalled();
  });
});

describe("savedSearchService.listSavedSearchRuns", () => {
  const runSummaries = [
    {
      id: "run_2",
      savedSearchId: "saved_search_1",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
      status: "success",
      startedAt: new Date("2026-06-08T13:00:00.000Z"),
      finishedAt: new Date("2026-06-08T13:00:01.000Z"),
      matchCount: 1,
      newMatchCount: 0,
      errorMessage: null,
    },
    {
      id: "run_1",
      savedSearchId: "saved_search_1",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
      status: "success",
      startedAt: new Date("2026-06-08T12:00:00.000Z"),
      finishedAt: new Date("2026-06-08T12:00:01.000Z"),
      matchCount: 2,
      newMatchCount: 2,
      errorMessage: null,
    },
  ];

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRunRepository.findBySavedSearchId).mockReset();
  });

  it("returns saved search metadata and run summaries without matches", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRunRepository.findBySavedSearchId).mockResolvedValue(runSummaries);

    const result = await savedSearchService.listSavedSearchRuns("saved_search_1", userId);

    expect(savedSearchRunRepository.findBySavedSearchId).toHaveBeenCalledWith("saved_search_1");
    expect(result).toEqual({
      savedSearch: savedSearchResponse,
      runs: [
        {
          id: "run_2",
          savedSearchId: "saved_search_1",
          query: "entry level software engineer",
          companySlugs: ["lumina-software", "harbor-analytics"],
          status: "success",
          startedAt: runSummaries[0].startedAt,
          finishedAt: runSummaries[0].finishedAt,
          matchCount: 1,
          newMatchCount: 0,
        },
        {
          id: "run_1",
          savedSearchId: "saved_search_1",
          query: "entry level software engineer",
          companySlugs: ["lumina-software", "harbor-analytics"],
          status: "success",
          startedAt: runSummaries[1].startedAt,
          finishedAt: runSummaries[1].finishedAt,
          matchCount: 2,
          newMatchCount: 2,
        },
      ],
    });
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(savedSearchService.listSavedSearchRuns("missing", userId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRunRepository.findBySavedSearchId).not.toHaveBeenCalled();
  });
});

describe("savedSearchService.getSavedSearchRun", () => {
  const runWithMatches = {
    id: "run_1",
    savedSearchId: "saved_search_1",
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    status: "success",
    startedAt: now,
    finishedAt: new Date("2026-06-08T12:00:01.000Z"),
    matchCount: 2,
    newMatchCount: 1,
    errorMessage: null,
    matches: [
      {
        id: "match_1",
        savedSearchRunId: "run_1",
        jobId: "job_1",
        rank: 1,
        score: 90,
        isNewMatch: true,
        matchedSignals: ["entry-level title"],
        penalties: [],
      },
      {
        id: "match_2",
        savedSearchRunId: "run_1",
        jobId: "job_2",
        rank: 2,
        score: 80,
        isNewMatch: false,
        matchedSignals: ["software engineer title"],
        penalties: [],
      },
    ],
  };

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRunRepository.findByIdWithMatches).mockReset();
  });

  it("returns saved search metadata, run metadata, and match metadata", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRunRepository.findByIdWithMatches).mockResolvedValue(runWithMatches);

    const result = await savedSearchService.getSavedSearchRun("saved_search_1", userId, "run_1");

    expect(savedSearchRunRepository.findByIdWithMatches).toHaveBeenCalledWith("run_1");
    expect(result).toEqual({
      savedSearch: savedSearchResponse,
      run: {
        id: "run_1",
        savedSearchId: "saved_search_1",
        query: "entry level software engineer",
        companySlugs: ["lumina-software", "harbor-analytics"],
        status: "success",
        startedAt: now,
        finishedAt: runWithMatches.finishedAt,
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
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.getSavedSearchRun("missing", userId, "run_1"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRunRepository.findByIdWithMatches).not.toHaveBeenCalled();
  });

  it("throws when the run does not exist", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRunRepository.findByIdWithMatches).mockResolvedValue(null);

    await expect(
      savedSearchService.getSavedSearchRun("saved_search_1", userId, "missing"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: 'Saved search run "missing" was not found',
    });
  });

  it("throws when the run belongs to a different saved search", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRunRepository.findByIdWithMatches).mockResolvedValue({
      ...runWithMatches,
      savedSearchId: "saved_search_2",
    });

    await expect(
      savedSearchService.getSavedSearchRun("saved_search_1", userId, "run_1"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: 'Saved search run "run_1" was not found',
    });
  });
});

describe("savedSearchService ownership", () => {
  const otherUserId = "user_2";

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockReset();
    vi.mocked(savedSearchRepository.update).mockReset();
    vi.mocked(savedSearchRepository.delete).mockReset();
    vi.mocked(searchService.search).mockReset();
    vi.mocked(savedSearchRunRepository.createSuccessfulRunWithMatches).mockReset();
  });

  it("returns NOT_FOUND when a different user tries to read a saved search", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.getSavedSearch("saved_search_1", otherUserId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("returns NOT_FOUND when a different user tries to update a saved search", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.updateSavedSearch("saved_search_1", otherUserId, {
        name: "Updated",
      }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRepository.update).not.toHaveBeenCalled();
  });

  it("returns NOT_FOUND when a different user tries to delete a saved search", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.deleteSavedSearch("saved_search_1", otherUserId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRepository.delete).not.toHaveBeenCalled();
  });

  it("returns NOT_FOUND when a different user tries to run a preview check", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.runSavedSearch("saved_search_1", otherUserId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(searchService.search).not.toHaveBeenCalled();
  });

  it("returns NOT_FOUND when a different user tries to create a persisted run", async () => {
    vi.mocked(savedSearchRepository.findByIdForUser).mockResolvedValue(null);

    await expect(
      savedSearchService.createSavedSearchRun("saved_search_1", otherUserId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRunRepository.createSuccessfulRunWithMatches).not.toHaveBeenCalled();
  });
});
