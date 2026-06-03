import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../db/prisma.js", () => ({
  prisma: {
    job: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { prisma } from "../../db/prisma.js";
import { jobIngestionRepository } from "../job-ingestion.repository.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN } from "../../types/job-status.js";

const closedAt = new Date("2026-06-03T12:00:00.000Z");

describe("jobIngestionRepository.closeOpenJobsNotInFetch", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.updateMany).mockReset();
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 0 });
  });

  it("closes open jobs for the source that were not in the fetch set", async () => {
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 2 });

    const count = await jobIngestionRepository.closeOpenJobsNotInFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: ["101", "102"],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenCalledWith({
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { notIn: ["101", "102"] },
      },
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });
    expect(count).toBe(2);
  });

  it("closes all open jobs with external ids when the seen set is empty", async () => {
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 5 });

    const count = await jobIngestionRepository.closeOpenJobsNotInFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: [],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenCalledWith({
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null },
      },
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });
    expect(count).toBe(5);
  });
});

describe("jobIngestionRepository.upsertIngestedJob", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.upsert).mockReset();
  });

  it("clears closedAt on update when a job reappears", async () => {
    vi.mocked(prisma.job.upsert).mockResolvedValue({} as never);

    const lastSeenAt = new Date("2026-06-03T12:00:00.000Z");

    await jobIngestionRepository.upsertIngestedJob({
      companyId: "company_1",
      companySourceId: "src_abc",
      externalJobId: "101",
      title: "Engineer",
      description: null,
      location: null,
      jobUrl: null,
      roleFamily: null,
      seniority: null,
      employmentType: null,
      status: JOB_STATUS_OPEN,
      lastSeenAt,
    });

    expect(prisma.job.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          closedAt: null,
          status: JOB_STATUS_OPEN,
        }),
        update: expect.objectContaining({
          closedAt: null,
          status: JOB_STATUS_OPEN,
          lastSeenAt,
        }),
      }),
    );
  });
});
