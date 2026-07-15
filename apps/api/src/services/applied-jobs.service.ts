import { userJobApplicationRepository } from "../repositories/user-job-application.repository.js";
import { AppliedJobsError } from "./applied-jobs.errors.js";

export type MarkJobAppliedResponse = {
  jobId: string;
  appliedAt: Date;
};

export const appliedJobsService = {
  async listAppliedJobIds(userId: string): Promise<string[]> {
    return userJobApplicationRepository.listAppliedJobIds(userId);
  },

  async markJobApplied(userId: string, jobId: string): Promise<MarkJobAppliedResponse> {
    const trimmedJobId = jobId.trim();
    if (trimmedJobId.length === 0) {
      throw new AppliedJobsError("INVALID_INPUT", "jobId is required");
    }

    const job = await userJobApplicationRepository.findJobById(trimmedJobId);
    if (job === null) {
      throw new AppliedJobsError("JOB_NOT_FOUND", `Job "${trimmedJobId}" was not found`);
    }

    const application = await userJobApplicationRepository.upsertApplied(
      userId,
      trimmedJobId,
    );

    return {
      jobId: application.jobId,
      appliedAt: application.appliedAt,
    };
  },
};
