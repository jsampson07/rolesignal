import { describe, expect, it } from "vitest";

import { GOLDEN_SEARCH_CASES } from "../__fixtures__/goldenSearchCases.js";
import { FUTURE_GOLDEN_SEARCH_CASES } from "../__fixtures__/goldenSearchCases.future.js";
import { filterRelevantResults, MIN_RELEVANCE_SCORE } from "../relevance.js";
import {
  findRanked,
  mockJob,
  rankJobsDetailed,
  type RankedJobDetailed,
} from "./testHelpers.js";

function relevantTitles(ranked: RankedJobDetailed[]): string[] {
  return filterRelevantResults(ranked).map((result) => result.job.title);
}

function assertGoldenCase(testCase: (typeof GOLDEN_SEARCH_CASES)[number]): void {
  const jobs = testCase.jobs.map((fixture) => mockJob(fixture));
  const ranked = rankJobsDetailed(testCase.query, jobs);
  const relevant = filterRelevantResults(ranked);
  const includedTitles = relevantTitles(ranked);

  for (const title of testCase.expectations.mustInclude) {
    expect(includedTitles, `${testCase.id}: expected "${title}" to be included`).toContain(
      title,
    );
  }

  for (const title of testCase.expectations.mustExclude) {
    const result = findRanked(ranked, title);

    expect(result, `${testCase.id}: expected "${title}" to be scored`).toBeDefined();
    expect(
      findRanked(relevant, title),
      `${testCase.id}: expected "${title}" to be excluded`,
    ).toBeUndefined();
    expect(
      result!.score,
      `${testCase.id}: expected "${title}" to fall below relevance cutoff`,
    ).toBeLessThan(MIN_RELEVANCE_SCORE);
  }

  for (const [higherTitle, lowerTitle] of testCase.expectations.orderBefore) {
    const higher = findRanked(ranked, higherTitle);
    const lower = findRanked(ranked, lowerTitle);

    expect(higher, `${testCase.id}: expected "${higherTitle}" to be scored`).toBeDefined();
    expect(lower, `${testCase.id}: expected "${lowerTitle}" to be scored`).toBeDefined();
    expect(
      higher!.score,
      `${testCase.id}: expected "${higherTitle}" to rank above "${lowerTitle}"`,
    ).toBeGreaterThan(lower!.score);
  }

  if (testCase.expectations.topResult) {
    expect(
      ranked[0]?.job.title,
      `${testCase.id}: expected top result to be "${testCase.expectations.topResult}"`,
    ).toBe(testCase.expectations.topResult);
  }

  for (const [title, titleExpectations] of Object.entries(
    testCase.expectations.byTitle ?? {},
  )) {
    const result = findRanked(ranked, title);

    expect(result, `${testCase.id}: expected "${title}" to be scored`).toBeDefined();

    if (titleExpectations.anySignals) {
      for (const signal of titleExpectations.anySignals) {
        expect(
          result!.matchedSignals,
          `${testCase.id}: expected "${title}" to include signal "${signal}"`,
        ).toContain(signal);
      }
    }

    if (titleExpectations.allPenalties) {
      for (const penalty of titleExpectations.allPenalties) {
        expect(
          result!.penalties,
          `${testCase.id}: expected "${title}" to include penalty "${penalty}"`,
        ).toContain(penalty);
      }
    }
  }
}

describe("golden search relevance", () => {
  it.each(GOLDEN_SEARCH_CASES.map((testCase) => [testCase.id, testCase] as const))(
    "%s",
    (_id, testCase) => {
      assertGoldenCase(testCase);
    },
  );
});

describe("future: experience-aware ranking", () => {
  for (const futureCase of FUTURE_GOLDEN_SEARCH_CASES) {
    it.todo(`[${futureCase.id}] ${futureCase.summary}`);
  }
});
