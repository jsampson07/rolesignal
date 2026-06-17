import { buildQuerySearchText } from "../normalize.js";
import { scoreJob } from "../scoreJob.js";
import type { JobForScoring, JobScoreResult } from "../search.types.js";

export function mockJob(
  overrides: Partial<JobForScoring> & Pick<JobForScoring, "title">,
): JobForScoring {
  return {
    description: null,
    roleFamily: null,
    seniority: null,
    location: null,
    skills: [],
    experienceMinYears: null,
    experienceMaxYears: null,
    experienceRequirementText: null,
    experienceConfidence: null,
    ...overrides,
  };
}

export type RankedJob = {
  job: JobForScoring;
  score: number;
};

export type RankedJobDetailed = RankedJob & JobScoreResult;

function fullTitleMatchRank(matchedSignals: readonly string[]): number {
  if (matchedSignals.includes("exact full title match")) {
    return 3;
  }
  if (matchedSignals.includes("near-exact full title prefix match")) {
    return 2;
  }
  if (matchedSignals.includes("base role title match")) {
    return 1;
  }
  return 0;
}

function sortRanked<T extends RankedJobDetailed>(ranked: T[]): T[] {
  return [...ranked].sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }

    const fullTitleRankDiff =
      fullTitleMatchRank(right.matchedSignals) - fullTitleMatchRank(left.matchedSignals);
    if (fullTitleRankDiff !== 0) {
      return fullTitleRankDiff;
    }

    return left.job.title.localeCompare(right.job.title);
  });
}

export function rankJobsDetailed(
  query: string,
  jobs: JobForScoring[],
): RankedJobDetailed[] {
  const normalizedQuery = buildQuerySearchText(query);

  return sortRanked(
    jobs.map((job) => ({
      job,
      ...scoreJob(normalizedQuery, job),
    })),
  );
}

export function rankJobs(query: string, jobs: JobForScoring[]): RankedJob[] {
  return rankJobsDetailed(query, jobs).map(({ job, score }) => ({ job, score }));
}

export function findRanked<T extends RankedJob>(
  ranked: T[],
  title: string,
): T | undefined {
  return ranked.find((result) => result.job.title === title);
}
