import { describe, expect, it } from "vitest";

import {
  DESCRIPTION_ONLY_BACKEND_FLOOD_TITLES,
  FULL_BREADTH_BENCHMARK_JOBS,
  GENERIC_SWE_FLOOD_TITLES,
  QUERY_BREADTH_BENCHMARK_JOBS,
  QUERY_BREADTH_BENCHMARK_QUERIES,
  SPECIALIZED_SWE_INCLUDE_TITLES,
  WEAK_TAXONOMY_BENCHMARK_JOBS,
} from "../__fixtures__/queryBreadthBenchmark.js";
import { filterRelevantResults, MIN_RELEVANCE_SCORE } from "../relevance.js";
import {
  findRanked,
  mockJob,
  rankJobsDetailed,
  type RankedJobDetailed,
} from "./testHelpers.js";

function relevantCount(
  query: string,
  jobs: readonly { title: string }[] = QUERY_BREADTH_BENCHMARK_JOBS,
): number {
  const ranked = rankJobsDetailed(
    query,
    jobs.map((fixture) => mockJob(fixture)),
  );
  return filterRelevantResults(ranked).length;
}

function relevantTitles(
  query: string,
  jobs: readonly { title: string }[] = QUERY_BREADTH_BENCHMARK_JOBS,
): string[] {
  const ranked = rankJobsDetailed(
    query,
    jobs.map((fixture) => mockJob(fixture)),
  );
  return filterRelevantResults(ranked).map((result) => result.job.title);
}

function rankBenchmark(
  query: string,
  jobs: readonly { title: string }[] = QUERY_BREADTH_BENCHMARK_JOBS,
): RankedJobDetailed[] {
  return rankJobsDetailed(
    query,
    jobs.map((fixture) => mockJob(fixture)),
  );
}

function expectRoughSubset(
  broadQuery: string,
  specializedQuery: string,
  jobs: readonly { title: string }[] = FULL_BREADTH_BENCHMARK_JOBS,
): void {
  const broadTitles = new Set(relevantTitles(broadQuery, jobs));
  const specializedTitles = relevantTitles(specializedQuery, jobs);
  const unexpected = specializedTitles.filter((title) => !broadTitles.has(title));

  expect(
    unexpected,
    `${specializedQuery} should be roughly subset-like vs ${broadQuery}; unexpected: ${unexpected.join(", ")}`,
  ).toEqual([]);
}

describe("query breadth benchmark guardrails", () => {
  it("includes specialized SWE roles in broad entry SWE query", () => {
    const titles = relevantTitles(QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe);

    for (const title of SPECIALIZED_SWE_INCLUDE_TITLES) {
      expect(titles, `expected broad SWE to include "${title}"`).toContain(title);
    }
  });

  it("adds software-engineering specialization signals for broad SWE matches", () => {
    const ranked = rankBenchmark(QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe);
    const backend = findRanked(ranked, "Backend Engineer I");

    expect(backend).toBeDefined();
    expect(backend!.matchedSignals.some((signal) => signal.includes("software engineering specialization"))).toBe(
      true,
    );
  });

  it("does not treat bare Engineer I as SWE without corroboration", () => {
    const ranked = rankBenchmark(QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe);

    for (const title of [
      "Mechanical Engineer I",
      "Electrical Engineer I",
      "Avionics Electrical Engineering Intern",
    ]) {
      const result = findRanked(ranked, title);
      expect(result, title).toBeDefined();
      expect(result!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
    }
  });

  it("keeps broad entry SWE at least as broad as entry backend engineer in fixture", () => {
    const broadCount = relevantCount(QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe);
    const specializedCount = relevantCount(
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
    );

    expect(broadCount).toBeGreaterThanOrEqual(specializedCount);
  });

  it("does not let specialization queries flood with generic SWE titles", () => {
    for (const query of [
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackend,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendSoftwareEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFrontendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFullStackEngineer,
    ]) {
      const ranked = rankBenchmark(query);

      for (const title of GENERIC_SWE_FLOOD_TITLES) {
        const result = findRanked(ranked, title);
        expect(result, `${query}: "${title}" should be scored`).toBeDefined();
        expect(
          result!.score,
          `${query}: generic SWE "${title}" should fall below relevance`,
        ).toBeLessThan(MIN_RELEVANCE_SCORE);
      }
    }
  });

  it("does not rescue SWE-misaligned jobs above relevance via specialization bonus", () => {
    const ranked = rankBenchmark(QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer);
    const backendIntern = findRanked(ranked, "Backend Intern");

    expect(backendIntern).toBeDefined();
    expect(backendIntern!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
    expect(backendIntern!.penalties).toContain(
      "title lacks software engineering alignment for query intent",
    );
    expect(
      backendIntern!.matchedSignals.some((signal) => signal.includes("backend specialization alignment")),
    ).toBe(false);
  });

  it("ranks backend-aligned roles above generic SWE on backend engineer query", () => {
    const ranked = rankBenchmark(QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer);
    const backend = findRanked(ranked, "Backend Engineer I");
    const generic = findRanked(ranked, "Software Engineer Early Career");

    expect(backend).toBeDefined();
    expect(generic).toBeDefined();
    expect(backend!.score).toBeGreaterThan(generic!.score);
    expect(generic!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
  });

  it("does not widen results when adding software engineer to backend specialization query", () => {
    const backendEngineerCount = relevantCount(
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
    );
    const backendSoftwareEngineerCount = relevantCount(
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendSoftwareEngineer,
    );

    expect(backendSoftwareEngineerCount).toBeLessThanOrEqual(backendEngineerCount);
  });

  it("applies monotonicity guardrails across backend, frontend, and fullstack", () => {
    const broadCount = relevantCount(QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe);

    for (const specializedQuery of [
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFrontendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFullStackEngineer,
    ]) {
      expect(broadCount).toBeGreaterThanOrEqual(relevantCount(specializedQuery));
    }
  });
});

describe("query breadth weak taxonomy guardrails", () => {
  it("does not include description-only generic SWE titles in entry backend queries", () => {
    for (const query of [
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackend,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
    ]) {
      const ranked = rankBenchmark(query, WEAK_TAXONOMY_BENCHMARK_JOBS);

      for (const title of DESCRIPTION_ONLY_BACKEND_FLOOD_TITLES) {
        const result = findRanked(ranked, title);
        expect(result, `${query}: "${title}"`).toBeDefined();
        expect(result!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
      }
    }
  });

  it("includes weak-taxonomy specialized entry roles in broad SWE when title signals are strong", () => {
    const titles = relevantTitles(
      QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe,
      WEAK_TAXONOMY_BENCHMARK_JOBS,
    );

    expect(titles).toContain("Backend Engineer I");
    expect(titles).toContain("Junior Backend Engineer");
    expect(titles).toContain("Frontend Engineer I");
    expect(titles).toContain("Full Stack Engineer - New Grad");
  });

  it("keeps specialized engineer queries roughly subset-like vs broad SWE on combined corpus", () => {
    for (const specializedQuery of [
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFrontendEngineer,
      QUERY_BREADTH_BENCHMARK_QUERIES.entryFullStackEngineer,
    ]) {
      expectRoughSubset(
        QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe,
        specializedQuery,
        FULL_BREADTH_BENCHMARK_JOBS,
      );
    }
  });

  it("keeps broad SWE broader than specialized backend on combined corpus", () => {
    const broadCount = relevantCount(
      QUERY_BREADTH_BENCHMARK_QUERIES.broadEntrySwe,
      FULL_BREADTH_BENCHMARK_JOBS,
    );
    const backendCount = relevantCount(
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackendEngineer,
      FULL_BREADTH_BENCHMARK_JOBS,
    );

    expect(broadCount).toBeGreaterThanOrEqual(backendCount);
  });

  it("does not let specialization bonuses rescue missing entry evidence on weak taxonomy jobs", () => {
    const ranked = rankBenchmark(
      QUERY_BREADTH_BENCHMARK_QUERIES.entryBackend,
      WEAK_TAXONOMY_BENCHMARK_JOBS,
    );
    const platform = findRanked(ranked, "Platform Engineer");

    expect(platform).toBeDefined();
    expect(platform!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
    expect(platform!.penalties).toContain("missing entry-level seniority and title signals");
  });
});
