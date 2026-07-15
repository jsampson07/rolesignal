import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SEARCH_LIMIT } from "../../search/parseSearchPagination.js";
import { jobRepository } from "../../repositories/job.repository.js";
import { appliedJobsService } from "../applied-jobs.service.js";
import { paginateSearchResponse, searchService } from "../search.service.js";

vi.mock("../../repositories/job.repository.js", () => ({
  jobRepository: {
    findOpenWithCompany: vi.fn(),
    countOpenJobs: vi.fn(),
    countOpenSearchCandidates: vi.fn(),
    findOpenSearchCandidates: vi.fn(),
    findOpenSearchCandidatesForScoring: vi.fn(),
  },
}));

vi.mock("../applied-jobs.service.js", () => ({
  appliedJobsService: {
    listAppliedJobIds: vi.fn(),
    markJobApplied: vi.fn(),
  },
}));

const now = new Date("2026-01-01T00:00:00.000Z");

function mockJobWithCompany(overrides: {
  id: string;
  title: string;
  companySlug: string;
  companyName: string;
  roleFamily: string;
  seniority: string;
  description?: string;
}) {
  return {
    id: overrides.id,
    companyId: `company-${overrides.companySlug}`,
    externalJobId: null,
    companySourceId: null,
    title: overrides.title,
    description: overrides.description ?? null,
    location: "Remote US",
    jobUrl: null,
    roleFamily: overrides.roleFamily,
    seniority: overrides.seniority,
    employmentType: "full_time",
    experienceMinYears: null,
    experienceMaxYears: null,
    experienceRequirementText: null,
    experienceConfidence: null,
    skills: [],
    status: "open",
    closedAt: null,
    missingRunCount: 0,
    reopenedAt: null,
    firstSeenAt: now,
    lastSeenAt: now,
    createdAt: now,
    updatedAt: now,
    company: {
      id: `company-${overrides.companySlug}`,
      name: overrides.companyName,
      slug: overrides.companySlug,
      websiteUrl: null,
      careersUrl: null,
      createdAt: now,
      updatedAt: now,
    },
  };
}

function expectPaginatedMeta(
  meta: {
    resultCount: number;
    totalMatches: number;
    returnedCount: number;
    limit: number;
    offset: number;
    hasMore: boolean;
    searchedCompanySlugs?: string[];
    searchedCompanyCount?: number;
  },
  expected: {
    totalMatches: number;
    returnedCount: number;
    limit?: number;
    offset?: number;
    hasMore: boolean;
    searchedCompanySlugs?: string[];
    searchedCompanyCount?: number;
  },
) {
  expect(meta.resultCount).toBe(expected.totalMatches);
  expect(meta.totalMatches).toBe(expected.totalMatches);
  expect(meta.returnedCount).toBe(expected.returnedCount);
  expect(meta.limit).toBe(expected.limit ?? DEFAULT_SEARCH_LIMIT);
  expect(meta.offset).toBe(expected.offset ?? 0);
  expect(meta.hasMore).toBe(expected.hasMore);

  if ("searchedCompanySlugs" in expected) {
    expect(meta.searchedCompanySlugs).toEqual(expected.searchedCompanySlugs);
  }

  if ("searchedCompanyCount" in expected) {
    expect(meta.searchedCompanyCount).toBe(expected.searchedCompanyCount);
  }
}

describe("searchService", () => {
  beforeEach(() => {
    vi.mocked(jobRepository.findOpenWithCompany).mockReset();
    vi.mocked(jobRepository.countOpenJobs).mockReset();
    vi.mocked(jobRepository.countOpenSearchCandidates).mockReset();
    vi.mocked(jobRepository.findOpenSearchCandidates).mockReset();
    vi.mocked(jobRepository.findOpenSearchCandidatesForScoring).mockReset();
    vi.mocked(appliedJobsService.listAppliedJobIds).mockReset();

    vi.mocked(jobRepository.countOpenJobs).mockResolvedValue(100);
    vi.mocked(jobRepository.countOpenSearchCandidates).mockResolvedValue(10);
  });

  it("passes parsed company slugs to the repository", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);
    vi.mocked(jobRepository.countOpenJobs).mockResolvedValue(0);
    vi.mocked(jobRepository.countOpenSearchCandidates).mockResolvedValue(0);

    await searchService.search("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
    });

    expect(jobRepository.countOpenJobs).toHaveBeenCalledWith({
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
  });

  it("excludes applied jobs when userId is provided", async () => {
    vi.mocked(appliedJobsService.listAppliedJobIds).mockResolvedValue(["job-applied"]);
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    await searchService.search("entry level software engineer", {
      userId: "user_1",
      pagination: { mode: "all" },
    });

    expect(appliedJobsService.listAppliedJobIds).toHaveBeenCalledWith("user_1");
    expect(jobRepository.findOpenWithCompany).toHaveBeenCalledWith({
      excludeJobIds: ["job-applied"],
    });
  });

  it("does not load applied jobs for anonymous search", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    await searchService.search("entry level software engineer", {
      pagination: { mode: "all" },
    });

    expect(appliedJobsService.listAppliedJobIds).not.toHaveBeenCalled();
    expect(jobRepository.findOpenWithCompany).toHaveBeenCalledWith(undefined);
  });

  it("uses the full open corpus for pagination mode all", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    await searchService.search("entry level software engineer", {
      pagination: { mode: "all" },
    });

    expect(jobRepository.findOpenWithCompany).toHaveBeenCalledWith(undefined);
    expect(jobRepository.countOpenJobs).not.toHaveBeenCalled();
  });

  it("does not pass company slugs to the repository when filtering all companies", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);
    vi.mocked(jobRepository.countOpenJobs).mockResolvedValue(0);
    vi.mocked(jobRepository.countOpenSearchCandidates).mockResolvedValue(0);

    await searchService.search("entry level software engineer");

    expect(jobRepository.countOpenJobs).toHaveBeenCalledWith(undefined);
  });

  it("scores and ranks returned jobs normally for a company-filtered search", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-entry",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-senior",
        title: "Senior Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    const response = await searchService.search("entry level software engineer", {
      companySlugs: ["lumina-software"],
    });

    expect(response.companySlugs).toEqual(["lumina-software"]);
    expect(response.results).toHaveLength(1);
    expectPaginatedMeta(response.meta, {
      totalMatches: 1,
      returnedCount: 1,
      hasMore: false,
      searchedCompanySlugs: ["lumina-software"],
      searchedCompanyCount: 1,
    });
    expect(response.results[0]?.job.title).toBe("New Grad Software Engineer");
    expect(response.results[0]?.matchedSignals.length).toBeGreaterThan(0);
    expect(response.results[0]?.matchTier).toBeDefined();
    expect(response.results[0]?.matchCategory).toBe("strict");
    expect(response.results[0]?.isFallbackMatch).toBe(false);
    expect(response.meta.matchGrouping).toEqual({
      strictMatchCount: 1,
      relatedMatchCount: 0,
      fallbackMatchCount: 0,
      fallbackActivated: false,
      fallbackReason: null,
      fallbackDetail: null,
    });
  });

  it("returns empty results for an unfiltered nonsense query with no meaningful matches", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-entry",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-senior",
        title: "Senior Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    const response = await searchService.search("quantum physicist");

    expect(response.companySlugs).toBeUndefined();
    expect(response.results).toEqual([]);
    expectPaginatedMeta(response.meta, {
      totalMatches: 0,
      returnedCount: 0,
      hasMore: false,
    });
  });

  it("returns empty results for a nonsense query with no meaningful matches", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-entry",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-senior",
        title: "Senior Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    const response = await searchService.search("quantum physicist", {
      companySlugs: ["lumina-software"],
    });

    expect(response.results).toEqual([]);
    expectPaginatedMeta(response.meta, {
      totalMatches: 0,
      returnedCount: 0,
      hasMore: false,
      searchedCompanyCount: 1,
    });
  });

  it("returns an empty result set without companySlugs when the repository returns no jobs", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    const response = await searchService.search("entry level software engineer", {
      companySlugs: ["unknown-company"],
    });

    expect(response.companySlugs).toEqual(["unknown-company"]);
    expect(response.results).toEqual([]);
    expectPaginatedMeta(response.meta, {
      totalMatches: 0,
      returnedCount: 0,
      hasMore: false,
      searchedCompanySlugs: ["unknown-company"],
      searchedCompanyCount: 1,
    });
  });

  it("includes pagination meta when searching all companies", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-entry",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const response = await searchService.search("entry level software engineer");

    expect(response.companySlugs).toBeUndefined();
    expectPaginatedMeta(response.meta, {
      totalMatches: 1,
      returnedCount: 1,
      hasMore: false,
    });
    expect(response.meta.resultCount).toBe(response.meta.totalMatches);
  });

  it("passes stored experience fields into scoring for entry-level searches", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      {
        ...mockJobWithCompany({
          id: "job-stretch",
          title: "Associate Software Engineer",
          companySlug: "lumina-software",
          companyName: "Lumina Software",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText:
          "3+ years of professional software engineering experience required",
        experienceConfidence: "high",
      },
      mockJobWithCompany({
        id: "job-new-grad",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const response = await searchService.search("entry level software engineer", {
      companySlugs: ["lumina-software"],
    });

    expect(response.results).toHaveLength(2);
    expect(response.results[0]?.job.title).toBe("New Grad Software Engineer");
    expect(response.results[1]?.penalties).toContain(
      "experience requirement is a possible stretch for entry-level intent",
    );
  });

  it("sets searchedCompanyCount to the number of requested slug filters", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    const response = await searchService.search("sales engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
    });

    expect(response.meta.searchedCompanyCount).toBe(2);
    expect(response.meta.searchedCompanySlugs).toEqual(["lumina-software", "harbor-analytics"]);
    expect(response.meta.resultCount).toBe(0);
  });

  it("paginates after sorting with default limit and offset", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-c",
        title: "Software Engineer III",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
      mockJobWithCompany({
        id: "job-a",
        title: "Software Engineer I",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-b",
        title: "Software Engineer II",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const firstPage = await searchService.search("software engineer", {
      pagination: { mode: "paginated", limit: 2, offset: 0 },
    });
    const secondPage = await searchService.search("software engineer", {
      pagination: { mode: "paginated", limit: 2, offset: 2 },
    });

    expect(firstPage.results.map((result) => result.job.id)).toEqual(["job-a", "job-b"]);
    expectPaginatedMeta(firstPage.meta, {
      totalMatches: 3,
      returnedCount: 2,
      limit: 2,
      offset: 0,
      hasMore: true,
    });

    expect(secondPage.results.map((result) => result.job.id)).toEqual(["job-c"]);
    expectPaginatedMeta(secondPage.meta, {
      totalMatches: 3,
      returnedCount: 1,
      limit: 2,
      offset: 2,
      hasMore: false,
    });
  });

  it("returns the full ranked result set when pagination mode is all", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-a",
        title: "Software Engineer I",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-b",
        title: "Software Engineer II",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-c",
        title: "Software Engineer III",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    const response = await searchService.search("software engineer", {
      pagination: { mode: "all" },
    });

    expect(response.results.map((result) => result.job.id)).toEqual(["job-a", "job-b", "job-c"]);
    expectPaginatedMeta(response.meta, {
      totalMatches: 3,
      returnedCount: 3,
      limit: 3,
      offset: 0,
      hasMore: false,
    });
  });

  it("includes display-safe query intent metadata for meaningful queries", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    const response = await searchService.search("entry level software engineer");

    expect(response.meta.queryIntent).toEqual({
      roleFamily: { value: "software_engineering", label: "Software engineering" },
      specialization: null,
      seniority: [{ value: "entry", label: "Entry-level" }],
      requestedSkills: [],
      titlePhrase: "software engineer",
      hasTitleSpecialization: false,
    });
  });

  it("omits query intent metadata for low-signal nonsense queries", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-entry",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const response = await searchService.search("quantum physicist");

    expect(response.meta.queryIntent).toBeUndefined();
  });

  it("activates fallback for strict entry-level frontend queries with no primary matches", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-generic",
        title: "Software Engineer Early Career",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-new-grad",
        title: "New Grad Software Engineer",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const response = await searchService.search("entry level frontend");

    expect(response.results.length).toBeGreaterThan(0);
    expect(response.meta.matchGrouping).toEqual({
      strictMatchCount: 0,
      relatedMatchCount: 0,
      fallbackMatchCount: response.results.length,
      fallbackActivated: true,
      fallbackReason: "No strict entry-level frontend matches found.",
      fallbackDetail:
        "Showing broader entry-level software engineering roles instead.",
    });
    expect(response.results.every((result) => result.isFallbackMatch)).toBe(true);
    expect(response.results.every((result) => result.matchCategory === "broader_fallback")).toBe(
      true,
    );
  });

  it("does not activate fallback when strict entry-level frontend matches exist", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-frontend",
        title: "Frontend Engineer - New Grad",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-generic",
        title: "Software Engineer Early Career",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ]);

    const response = await searchService.search("entry level frontend");

    expect(response.results.some((result) => result.job.title.includes("Frontend"))).toBe(true);
    expect(response.meta.matchGrouping?.fallbackActivated).toBe(false);
    expect(response.results.every((result) => !result.isFallbackMatch)).toBe(true);
    expect(response.results.some((result) => result.job.title.includes("Software Engineer Early Career"))).toBe(
      false,
    );
  });
});

describe("paginateSearchResponse", () => {
  it("slices an all-mode response while preserving total match counts", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([
      mockJobWithCompany({
        id: "job-a",
        title: "Software Engineer I",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-b",
        title: "Software Engineer II",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJobWithCompany({
        id: "job-c",
        title: "Software Engineer III",
        companySlug: "lumina-software",
        companyName: "Lumina Software",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    const fullSearch = await searchService.search("software engineer", {
      pagination: { mode: "all" },
    });
    const firstPage = paginateSearchResponse(fullSearch, { limit: 2, offset: 0 });

    expect(firstPage.results.map((result) => result.job.id)).toEqual(["job-a", "job-b"]);
    expectPaginatedMeta(firstPage.meta, {
      totalMatches: 3,
      returnedCount: 2,
      limit: 2,
      offset: 0,
      hasMore: true,
    });
    expect(firstPage.meta.queryIntent).toEqual(fullSearch.meta.queryIntent);
  });
});
