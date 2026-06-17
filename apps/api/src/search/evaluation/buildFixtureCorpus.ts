import { GOLDEN_SEARCH_CASES } from "../__fixtures__/goldenSearchCases.js";
import { FULL_BREADTH_BENCHMARK_JOBS } from "../__fixtures__/queryBreadthBenchmark.js";
import type { JobForScoring } from "../search.types.js";
import { normalizeAuditTitle } from "./normalizeAuditTitle.js";

function fixtureKey(job: Pick<JobForScoring, "title">): string {
  return normalizeAuditTitle(job.title);
}

function toJobForScoring(
  fixture: Partial<JobForScoring> & Pick<JobForScoring, "title">,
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
    ...fixture,
  };
}

/** Deduplicated synthetic corpus from golden cases and breadth benchmark fixtures. */
export function buildFixtureCorpus(): JobForScoring[] {
  const byTitle = new Map<string, JobForScoring>();

  for (const testCase of GOLDEN_SEARCH_CASES) {
    for (const job of testCase.jobs) {
      const normalized = toJobForScoring(job);
      byTitle.set(fixtureKey(normalized), normalized);
    }
  }

  for (const job of FULL_BREADTH_BENCHMARK_JOBS) {
    const normalized = toJobForScoring(job);
    byTitle.set(fixtureKey(normalized), normalized);
  }

  return [...byTitle.values()].sort((left, right) => left.title.localeCompare(right.title));
}

export const FIXTURE_CORPUS_SOURCE =
  "goldenSearchCases + queryBreadthBenchmark (deduplicated by title)";
