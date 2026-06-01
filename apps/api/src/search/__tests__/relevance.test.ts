import { describe, expect, it } from "vitest";

import { mockJob, rankJobs } from "./testHelpers.js";
import { filterRelevantResults, MIN_RELEVANCE_SCORE } from "../relevance.js";

describe("filterRelevantResults", () => {
  it("removes zero-score jobs that have no meaningful match", () => {
    const ranked = rankJobs("quantum physicist", [
      mockJob({
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ]);

    expect(ranked.every((result) => result.score === 0)).toBe(true);
    expect(filterRelevantResults(ranked)).toEqual([]);
  });

  it("keeps clearly relevant matches for demo queries", () => {
    const jobs = [
      mockJob({
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
      mockJob({
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      }),
    ];

    expect(
      filterRelevantResults(rankJobs("entry level software engineer", jobs)).length,
    ).toBeGreaterThan(0);
    expect(
      filterRelevantResults(rankJobs("senior software engineer", jobs)).length,
    ).toBeGreaterThan(0);
    expect(filterRelevantResults(rankJobs("sales engineer", jobs)).length).toBeGreaterThan(0);
  });

  it("uses a minimum score of 15", () => {
    expect(MIN_RELEVANCE_SCORE).toBe(15);
  });
});
