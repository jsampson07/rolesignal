import { beforeEach, describe, expect, it, vi } from "vitest";

import { jobRepository } from "../../repositories/job.repository.js";
import { searchService } from "../search.service.js";

vi.mock("../../repositories/job.repository.js", () => ({
  jobRepository: {
    findOpenWithCompany: vi.fn(),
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
      createdAt: now,
      updatedAt: now,
    },
  };
}

describe("searchService", () => {
  beforeEach(() => {
    vi.mocked(jobRepository.findOpenWithCompany).mockReset();
  });

  it("passes parsed company slugs to the repository", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    await searchService.search("entry level software engineer", {
      companySlugs: ["lumina-software", "harbor-analytics"],
    });

    expect(jobRepository.findOpenWithCompany).toHaveBeenCalledWith({
      companySlugs: ["lumina-software", "harbor-analytics"],
    });
  });

  it("does not pass company slugs to the repository when filtering all companies", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    await searchService.search("entry level software engineer");

    expect(jobRepository.findOpenWithCompany).toHaveBeenCalledWith(undefined);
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
    expect(response.meta).toEqual({
      resultCount: 1,
      searchedCompanySlugs: ["lumina-software"],
      searchedCompanyCount: 1,
    });
    expect(response.results[0]?.job.title).toBe("New Grad Software Engineer");
    expect(response.results[0]?.matchedSignals.length).toBeGreaterThan(0);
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
    expect(response.meta).toEqual({ resultCount: 0 });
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
    expect(response.meta.resultCount).toBe(0);
    expect(response.meta.searchedCompanyCount).toBe(1);
  });

  it("returns an empty result set without companySlugs when the repository returns no jobs", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    const response = await searchService.search("entry level software engineer", {
      companySlugs: ["unknown-company"],
    });

    expect(response.companySlugs).toEqual(["unknown-company"]);
    expect(response.results).toEqual([]);
    expect(response.meta).toEqual({
      resultCount: 0,
      searchedCompanySlugs: ["unknown-company"],
      searchedCompanyCount: 1,
    });
  });

  it("includes resultCount only in meta when searching all companies", async () => {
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
    expect(response.meta).toEqual({ resultCount: 1 });
    expect(response.meta.resultCount).toBe(response.results.length);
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
});
