import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/user-job-application.repository.js", () => ({
  userJobApplicationRepository: {
    listAppliedJobIds: vi.fn(),
    upsertApplied: vi.fn(),
    findJobById: vi.fn(),
  },
}));

import { userJobApplicationRepository } from "../../repositories/user-job-application.repository.js";
import { AppliedJobsError } from "../applied-jobs.errors.js";
import { appliedJobsService } from "../applied-jobs.service.js";

const now = new Date("2026-07-15T12:00:00.000Z");

describe("appliedJobsService", () => {
  beforeEach(() => {
    vi.mocked(userJobApplicationRepository.listAppliedJobIds).mockReset();
    vi.mocked(userJobApplicationRepository.upsertApplied).mockReset();
    vi.mocked(userJobApplicationRepository.findJobById).mockReset();
  });

  it("lists applied job ids for a user", async () => {
    vi.mocked(userJobApplicationRepository.listAppliedJobIds).mockResolvedValue([
      "job_1",
      "job_2",
    ]);

    await expect(appliedJobsService.listAppliedJobIds("user_1")).resolves.toEqual([
      "job_1",
      "job_2",
    ]);
  });

  it("upserts an applied job when the job exists", async () => {
    vi.mocked(userJobApplicationRepository.findJobById).mockResolvedValue({ id: "job_1" });
    vi.mocked(userJobApplicationRepository.upsertApplied).mockResolvedValue({
      jobId: "job_1",
      appliedAt: now,
    });

    await expect(appliedJobsService.markJobApplied("user_1", "job_1")).resolves.toEqual({
      jobId: "job_1",
      appliedAt: now,
    });
    expect(userJobApplicationRepository.upsertApplied).toHaveBeenCalledWith("user_1", "job_1");
  });

  it("rejects an empty jobId", async () => {
    await expect(appliedJobsService.markJobApplied("user_1", "   ")).rejects.toBeInstanceOf(
      AppliedJobsError,
    );
    expect(userJobApplicationRepository.findJobById).not.toHaveBeenCalled();
  });

  it("rejects a missing job", async () => {
    vi.mocked(userJobApplicationRepository.findJobById).mockResolvedValue(null);

    await expect(appliedJobsService.markJobApplied("user_1", "missing")).rejects.toMatchObject({
      code: "JOB_NOT_FOUND",
    });
    expect(userJobApplicationRepository.upsertApplied).not.toHaveBeenCalled();
  });
});
