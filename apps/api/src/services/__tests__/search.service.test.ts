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
    title: overrides.title,
    description: overrides.description ?? null,
    location: "Remote US",
    jobUrl: null,
    roleFamily: overrides.roleFamily,
    seniority: overrides.seniority,
    employmentType: "full_time",
    status: "open",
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
    expect(response.results).toHaveLength(2);
    expect(response.results[0]?.job.title).toBe("New Grad Software Engineer");
    expect(response.results[1]?.job.title).toBe("Senior Software Engineer");
    expect(response.results[0]!.score).toBeGreaterThan(response.results[1]!.score);
    expect(response.results[0]?.matchedSignals.length).toBeGreaterThan(0);
  });

  it("returns an empty result set without companySlugs when the repository returns no jobs", async () => {
    vi.mocked(jobRepository.findOpenWithCompany).mockResolvedValue([]);

    const response = await searchService.search("entry level software engineer", {
      companySlugs: ["unknown-company"],
    });

    expect(response.companySlugs).toEqual(["unknown-company"]);
    expect(response.results).toEqual([]);
  });
});
