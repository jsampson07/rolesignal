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
import {
  JOB_MISSING_RUN_CLOSE_THRESHOLD,
  JOB_STATUS_CLOSED,
  JOB_STATUS_OPEN,
} from "../../types/job-status.js";

const closedAt = new Date("2026-06-03T12:00:00.000Z");

describe("jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.updateMany).mockReset();
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 0 });
  });

  it("increments missingRunCount without closing on the first missed successful run", async () => {
    const count = await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: ["101", "102"],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.job.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null, notIn: ["101", "102"] },
      },
      data: {
        missingRunCount: { increment: 1 },
      },
    });
    expect(prisma.job.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null, notIn: ["101", "102"] },
        missingRunCount: { gte: JOB_MISSING_RUN_CLOSE_THRESHOLD },
      },
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });
    expect(count).toBe(0);
  });

  it("increments missingRunCount without closing on the second missed successful run", async () => {
    const count = await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: ["101"],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null, notIn: ["101"] },
      },
      data: {
        missingRunCount: { increment: 1 },
      },
    });
    expect(count).toBe(0);
  });

  it("closes jobs that reach the threshold on the third missed successful run", async () => {
    vi.mocked(prisma.job.updateMany)
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });

    const count = await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: ["101"],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null, notIn: ["101"] },
        missingRunCount: { gte: JOB_MISSING_RUN_CLOSE_THRESHOLD },
      },
      data: {
        status: JOB_STATUS_CLOSED,
        closedAt,
      },
    });
    expect(count).toBe(1);
  });

  it("excludes jobs with null externalJobId when the seen set is non-empty", async () => {
    await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: ["101"],
      closedAt,
    });

    const incrementCall = vi.mocked(prisma.job.updateMany).mock.calls[0]?.[0];
    const closeCall = vi.mocked(prisma.job.updateMany).mock.calls[1]?.[0];

    expect(incrementCall?.where).toEqual({
      companySourceId: "src_abc",
      status: JOB_STATUS_OPEN,
      externalJobId: { not: null, notIn: ["101"] },
    });
    expect(closeCall?.where).toEqual({
      companySourceId: "src_abc",
      status: JOB_STATUS_OPEN,
      externalJobId: { not: null, notIn: ["101"] },
      missingRunCount: { gte: JOB_MISSING_RUN_CLOSE_THRESHOLD },
    });
  });

  it("increments all open jobs with external ids when the seen set is empty", async () => {
    await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
      companySourceId: "src_abc",
      seenExternalJobIds: [],
      closedAt,
    });

    expect(prisma.job.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        companySourceId: "src_abc",
        status: JOB_STATUS_OPEN,
        externalJobId: { not: null },
      },
      data: {
        missingRunCount: { increment: 1 },
      },
    });
  });
});

describe("jobIngestionRepository.upsertIngestedJob", () => {
  beforeEach(() => {
    vi.mocked(prisma.job.upsert).mockReset();
  });

  it("clears closedAt and resets missingRunCount on update when a job reappears", async () => {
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
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      lastSeenAt,
    });

    expect(prisma.job.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          closedAt: null,
          missingRunCount: 0,
          status: JOB_STATUS_OPEN,
        }),
        update: expect.objectContaining({
          closedAt: null,
          missingRunCount: 0,
          status: JOB_STATUS_OPEN,
          lastSeenAt,
        }),
      }),
    );
  });

  it("sets reopenedAt when reopening a previously closed job", async () => {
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
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      lastSeenAt,
      reopenedAt: lastSeenAt,
    });

    expect(prisma.job.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({
          reopenedAt: lastSeenAt,
          closedAt: null,
          missingRunCount: 0,
          status: JOB_STATUS_OPEN,
        }),
      }),
    );
  });

  it("does not set reopenedAt on update when the job was already open", async () => {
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
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      lastSeenAt,
    });

    const call = vi.mocked(prisma.job.upsert).mock.calls[0]?.[0];
    expect(call?.update).not.toHaveProperty("reopenedAt");
  });
});
