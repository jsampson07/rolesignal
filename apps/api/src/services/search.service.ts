import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
import { buildQuerySearchText } from "../search/normalize.js";
import { filterRelevantResults } from "../search/relevance.js";
import { scoreJob } from "../search/scoreJob.js";
import type { SearchResponse } from "../search/search.types.js";

type JobWithCompany = Parameters<typeof toJobResponse>[0];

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

export const searchService = {
  async search(query: string, options?: { companySlugs?: string[] }): Promise<SearchResponse> {
    const trimmedQuery = query.trim();
    const normalizedQuery = buildQuerySearchText(trimmedQuery);
    const companySlugs = options?.companySlugs;
    const jobs: JobWithCompany[] = await jobRepository.findOpenWithCompany(
      companySlugs && companySlugs.length > 0 ? { companySlugs } : undefined,
    );

    const results = filterRelevantResults(
      jobs
        .map((job) => {
          const scoring = scoreJob(normalizedQuery, {
            title: job.title,
            description: job.description,
            roleFamily: job.roleFamily,
            seniority: job.seniority,
            location: job.location,
            skills: job.skills,
            experienceMinYears: job.experienceMinYears,
            experienceMaxYears: job.experienceMaxYears,
            experienceRequirementText: job.experienceRequirementText,
            experienceConfidence: job.experienceConfidence,
          });

          return {
            job: toJobResponse(job),
            score: scoring.score,
            matchedSignals: scoring.matchedSignals,
            penalties: scoring.penalties,
          };
        })
        .sort((left, right) => {
          if (right.score !== left.score) {
            return right.score - left.score;
          }

          const fullTitleRankDiff =
            fullTitleMatchRank(right.matchedSignals) -
            fullTitleMatchRank(left.matchedSignals);
          if (fullTitleRankDiff !== 0) {
            return fullTitleRankDiff;
          }

          return left.job.title.localeCompare(right.job.title);
        }),
    );

    const hasCompanyFilter = Boolean(companySlugs && companySlugs.length > 0);

    return {
      query: trimmedQuery,
      ...(hasCompanyFilter ? { companySlugs } : {}),
      results,
      meta: {
        resultCount: results.length,
        ...(hasCompanyFilter
          ? {
              searchedCompanySlugs: companySlugs,
              searchedCompanyCount: companySlugs!.length,
            }
          : {}),
      },
    };
  },
};
