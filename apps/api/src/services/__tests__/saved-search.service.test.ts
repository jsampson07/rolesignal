import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/saved-search.repository.js", () => ({
  savedSearchRepository: {
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../search.service.js", () => ({
  searchService: {
    search: vi.fn(),
  },
}));

import { savedSearchRepository } from "../../repositories/saved-search.repository.js";
import { SavedSearchError } from "../saved-search.errors.js";
import { savedSearchService } from "../saved-search.service.js";
import { searchService } from "../search.service.js";

const now = new Date("2026-06-07T12:00:00.000Z");

const savedSearchRecord = {
  id: "saved_search_1",
  name: "Entry-level SWE",
  query: "entry level software engineer",
  companySlugs: ["lumina-software", "harbor-analytics"],
  createdAt: now,
  updatedAt: now,
};

describe("savedSearchService.createSavedSearch", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.create).mockReset();
  });

  it("creates a saved search with trimmed query and normalized company slugs", async () => {
    vi.mocked(savedSearchRepository.create).mockResolvedValue(savedSearchRecord);

    const result = await savedSearchService.createSavedSearch({
      name: " Entry-level SWE ",
      query: " entry level software engineer ",
      companySlugs: [" Lumina-Software ", "lumina-software", "Harbor_Analytics"],
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
      name: "Entry-level SWE",
      query: "entry level software engineer",
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
    expect(result).toEqual(savedSearchRecord);
  });

  it("stores null name and empty companySlugs when omitted", async () => {
    vi.mocked(savedSearchRepository.create).mockResolvedValue({
      ...savedSearchRecord,
      name: null,
      companySlugs: [],
    });

    await savedSearchService.createSavedSearch({
      query: "entry level software engineer",
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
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

    await savedSearchService.createSavedSearch({
      name: "   ",
      query: "entry level software engineer",
    });

    expect(savedSearchRepository.create).toHaveBeenCalledWith({
      name: null,
      query: "entry level software engineer",
      companySlugs: [],
    });
  });

  it("throws when query is empty", async () => {
    await expect(
      savedSearchService.createSavedSearch({ query: "   " }),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(savedSearchRepository.create).not.toHaveBeenCalled();
  });

  it("throws when a company slug has invalid format", async () => {
    await expect(
      savedSearchService.createSavedSearch({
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
    vi.mocked(savedSearchRepository.findById).mockReset();
    vi.mocked(savedSearchRepository.update).mockReset();
  });

  it("updates only provided fields", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.update).mockResolvedValue({
      ...savedSearchRecord,
      name: "Updated name",
    });

    const result = await savedSearchService.updateSavedSearch("saved_search_1", {
      name: " Updated name ",
    });

    expect(savedSearchRepository.update).toHaveBeenCalledWith("saved_search_1", {
      name: "Updated name",
    });
    expect(result.name).toBe("Updated name");
  });

  it("replaces companySlugs with an empty array when provided", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.update).mockResolvedValue({
      ...savedSearchRecord,
      companySlugs: [],
    });

    await savedSearchService.updateSavedSearch("saved_search_1", {
      companySlugs: [],
    });

    expect(savedSearchRepository.update).toHaveBeenCalledWith("saved_search_1", {
      companySlugs: [],
    });
  });

  it("throws when no updatable fields are provided", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(savedSearchRecord);

    await expect(
      savedSearchService.updateSavedSearch("saved_search_1", {}),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(savedSearchRepository.update).not.toHaveBeenCalled();
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(null);

    await expect(
      savedSearchService.updateSavedSearch("missing", { query: "software engineer" }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof SavedSearchError && error.code === "NOT_FOUND",
    );
  });
});

describe("savedSearchService.deleteSavedSearch", () => {
  beforeEach(() => {
    vi.mocked(savedSearchRepository.findById).mockReset();
    vi.mocked(savedSearchRepository.delete).mockReset();
  });

  it("deletes an existing saved search", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(savedSearchRecord);
    vi.mocked(savedSearchRepository.delete).mockResolvedValue(savedSearchRecord);

    await savedSearchService.deleteSavedSearch("saved_search_1");

    expect(savedSearchRepository.delete).toHaveBeenCalledWith("saved_search_1");
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(null);

    await expect(savedSearchService.deleteSavedSearch("missing")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(savedSearchRepository.delete).not.toHaveBeenCalled();
  });
});

describe("savedSearchService.runSavedSearch", () => {
  const mockSearchResponse = {
    query: "entry level software engineer",
    companySlugs: ["lumina-software", "harbor-analytics"],
    results: [],
    meta: {
      resultCount: 0,
      searchedCompanySlugs: ["lumina-software", "harbor-analytics"],
      searchedCompanyCount: 2,
    },
  };

  beforeEach(() => {
    vi.mocked(savedSearchRepository.findById).mockReset();
    vi.mocked(searchService.search).mockReset();
  });

  it("loads the saved search and returns search results for scoped company slugs", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(savedSearchRecord);
    vi.mocked(searchService.search).mockResolvedValue(mockSearchResponse);

    const result = await savedSearchService.runSavedSearch("saved_search_1");

    expect(savedSearchRepository.findById).toHaveBeenCalledWith("saved_search_1");
    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
    expect(result).toEqual({
      savedSearch: savedSearchRecord,
      search: mockSearchResponse,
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
      meta: { resultCount: 0 },
    };

    vi.mocked(savedSearchRepository.findById).mockResolvedValue(allCompaniesRecord);
    vi.mocked(searchService.search).mockResolvedValue(allCompaniesSearchResponse);

    const result = await savedSearchService.runSavedSearch("saved_search_1");

    expect(searchService.search).toHaveBeenCalledWith("entry level software engineer", {
      companySlugs: [],
    });
    expect(result).toEqual({
      savedSearch: allCompaniesRecord,
      search: allCompaniesSearchResponse,
    });
  });

  it("throws when the saved search does not exist", async () => {
    vi.mocked(savedSearchRepository.findById).mockResolvedValue(null);

    await expect(savedSearchService.runSavedSearch("missing")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(searchService.search).not.toHaveBeenCalled();
  });
});
