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

  it("fetches candidate rows with company include and stable ordering", async () => {
    vi.mocked(prisma.job.findMany).mockResolvedValue([]);

    await jobRepository.findOpenSearchCandidates({
      AND: [{ status: "open" }, { OR: [{ title: { contains: "engineer", mode: "insensitive" } }] }],
    });

    expect(prisma.job.findMany).toHaveBeenCalledWith({
      where: {
        AND: [{ status: "open" }, { OR: [{ title: { contains: "engineer", mode: "insensitive" } }] }],
      },
      include: { company: true },
      orderBy: [{ company: { name: "asc" } }, { title: "asc" }],
    });
  });
});
