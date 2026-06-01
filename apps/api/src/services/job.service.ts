import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
import type { JobResponse } from "../types/job.types.js";

export const jobService = {
  async listJobs(): Promise<JobResponse[]> {
    const jobs = await jobRepository.findAllWithCompany();
    return jobs.map(toJobResponse);
  },
};
