import { buildQuerySearchText } from "../normalize.js";
import { scoreJob } from "../scoreJob.js";
import type { JobForScoring } from "../search.types.js";

export function mockJob(
  overrides: Partial<JobForScoring> & Pick<JobForScoring, "title">,
): JobForScoring {
  return {
    description: null,
    roleFamily: null,
    seniority: null,
    location: null,
    ...overrides,
  };
}

export type RankedJob = {
  job: JobForScoring;
  score: number;
};

export function rankJobs(query: string, jobs: JobForScoring[]): RankedJob[] {
  const normalizedQuery = buildQuerySearchText(query);

  return jobs
    .map((job) => ({
      job,
      score: scoreJob(normalizedQuery, job).score,
    }))
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return left.job.title.localeCompare(right.job.title);
    });
}

export function findRanked(
  ranked: RankedJob[],
  title: string,
): RankedJob | undefined {
  return ranked.find((result) => result.job.title === title);
}
