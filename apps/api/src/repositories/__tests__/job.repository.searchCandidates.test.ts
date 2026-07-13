import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "../../db/prisma.js";
import { jobRepository } from "../job.repository.js";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    job: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

describe("jobRepository search candidate methods", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.findMany).mockReset();
    vi.mocked(prisma.job.count).mockReset();
  });

  it("counts open jobs with optional company slug filters", async () => {
    vi.mocked(prisma.job.count).mockResolvedValue(42);

    await jobRepository.countOpenJobs({ companySlugs: ["lumina-software"] });

    expect(prisma.job.count).toHaveBeenCalledWith({
      where: {
        status: "open",
        company: { slug: { in: ["lumina-software"] } },
      },
    });
  });

  it("counts candidate rows from a custom where clause", async () => {
    vi.mocked(prisma.job.count).mockResolvedValue(17);

    await jobRepository.countOpenSearchCandidates({
      AND: [{ status: "open" }, { OR: [{ roleFamily: "software_engineering" }] }],
    });

    expect(prisma.job.count).toHaveBeenCalledWith({
      where: {
        AND: [{ status: "open" }, { OR: [{ roleFamily: "software_engineering" }] }],
      },
    });
  });

  it("fetches scoring candidate rows with a slim projection and no pre-scoring sort", async () => {
    vi.mocked(prisma.job.findMany).mockResolvedValue([]);

    await jobRepository.findOpenSearchCandidatesForScoring({
      AND: [{ status: "open" }, { OR: [{ title: { contains: "engineer", mode: "insensitive" } }] }],
    });

    expect(prisma.job.findMany).toHaveBeenCalledWith({
      where: {
        AND: [{ status: "open" }, { OR: [{ title: { contains: "engineer", mode: "insensitive" } }] }],
      },
      select: expect.objectContaining({
        id: true,
        title: true,
        description: true,
        roleFamily: true,
        seniority: true,
        skills: true,
        company: {
          select: {
            id: true,
            name: true,
            slug: true,
            websiteUrl: true,
          },
        },
      }),
    });

    const call = vi.mocked(prisma.job.findMany).mock.calls[0]?.[0];
    expect(call).not.toHaveProperty("orderBy");
    expect(call).not.toHaveProperty("include");
  });
});
