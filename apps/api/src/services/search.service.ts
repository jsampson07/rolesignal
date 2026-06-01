import { toJobResponse } from "../mappers/job.mapper.js";
import { jobRepository } from "../repositories/job.repository.js";
import { buildQuerySearchText } from "../search/normalize.js";
import { scoreJob } from "../search/scoreJob.js";
import type { SearchResponse } from "../search/search.types.js";

type JobWithCompany = Parameters<typeof toJobResponse>[0];

export const searchService = {
  async search(query: string, options?: { companySlugs?: string[] }): Promise<SearchResponse> {
    const trimmedQuery = query.trim();
    const normalizedQuery = buildQuerySearchText(trimmedQuery);
    const companySlugs = options?.companySlugs;
    const jobs: JobWithCompany[] = await jobRepository.findOpenWithCompany(
      companySlugs && companySlugs.length > 0 ? { companySlugs } : undefined,
    );

    const results = jobs
      .map((job) => {
        const scoring = scoreJob(normalizedQuery, {
          title: job.title,
          description: job.description,
          roleFamily: job.roleFamily,
          seniority: job.seniority,
          location: job.location,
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

        return left.job.title.localeCompare(right.job.title);
      });

    return {
      query: trimmedQuery,
      ...(companySlugs && companySlugs.length > 0 ? { companySlugs } : {}),
      results,
    };
  },
};
