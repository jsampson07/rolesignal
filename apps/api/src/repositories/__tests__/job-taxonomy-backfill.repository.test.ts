import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    job: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import {
  jobTaxonomyBackfillRepository,
  jobTaxonomyBackfillRepositoryInternals,
} from "../job-taxonomy-backfill.repository.js";

describe("jobTaxonomyBackfillRepository.findJobsBatch", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.findMany).mockReset();
    vi.mocked(prisma.job.findMany).mockResolvedValue([]);
  });

  it("filters incomplete open jobs by default query shape", async () => {
    await jobTaxonomyBackfillRepository.findJobsBatch({
      take: 50,
      status: "open",
      incompleteOnly: true,
    });

    expect(prisma.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "open",
          OR: [
            { skills: { isEmpty: true } },
            {
              AND: [
                { experienceMinYears: null },
                { experienceMaxYears: null },
                { experienceRequirementText: null },
                { experienceConfidence: null },
              ],
            },
          ],
        },
      }),
    );
  });

  it("omits incomplete filter when refresh mode is requested", async () => {
    await jobTaxonomyBackfillRepository.findJobsBatch({
      take: 50,
      status: "all",
      incompleteOnly: false,
      companySlug: "lumina-software",
    });

    expect(prisma.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          company: {
            slug: "lumina-software",
          },
        },
      }),
    );

    const call = vi.mocked(prisma.job.findMany).mock.calls[0]?.[0];
    expect(call?.where).not.toHaveProperty("OR");
    expect(call?.where).not.toHaveProperty("status");
  });
});

describe("jobTaxonomyBackfillRepository.updateJobTaxonomyFields", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.update).mockReset();
  });

  it("updates only taxonomy columns", async () => {
    await jobTaxonomyBackfillRepository.updateJobTaxonomyFields("job_1", {
      skills: ["TypeScript", "React"],
      experienceMinYears: 3,
      experienceMaxYears: null,
      experienceRequirementText: "3+ years",
      experienceConfidence: "high",
    });

    expect(prisma.job.update).toHaveBeenCalledWith({
      where: { id: "job_1" },
      data: {
        skills: ["TypeScript", "React"],
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years",
        experienceConfidence: "high",
      },
    });
  });
});

describe("jobTaxonomyBackfillRepositoryInternals", () => {
  it("maps status filters to Prisma where clauses", () => {
    expect(jobTaxonomyBackfillRepositoryInternals.buildStatusWhere("open")).toEqual({
      status: "open",
    });
    expect(jobTaxonomyBackfillRepositoryInternals.buildStatusWhere("closed")).toEqual({
      status: "closed",
    });
    expect(jobTaxonomyBackfillRepositoryInternals.buildStatusWhere("all")).toEqual({});
  });
});
