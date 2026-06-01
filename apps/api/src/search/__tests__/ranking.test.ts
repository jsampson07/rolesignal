import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../scoreJob.js";
import { filterRelevantResults, MIN_RELEVANCE_SCORE } from "../relevance.js";
import { findRanked, mockJob, rankJobs } from "./testHelpers.js";

describe("search ranking invariants", () => {
  describe('"entry level software engineer"', () => {
    const entryJobs = [
      mockJob({
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "University Graduate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ];

    const excludedJobs = [
      mockJob({
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
      mockJob({
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      }),
      mockJob({
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      }),
      mockJob({
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      }),
    ];

    it("ranks entry-level software engineering roles above senior, staff, manager, and sales roles", () => {
      const ranked = rankJobs("entry level software engineer", [
        ...entryJobs,
        ...excludedJobs,
      ]);

      const entryScores = entryJobs.map(
        (job) => findRanked(ranked, job.title)!.score,
      );
      const excludedScores = excludedJobs.map(
        (job) => findRanked(ranked, job.title)!.score,
      );

      expect(Math.min(...entryScores)).toBeGreaterThan(Math.max(...excludedScores));
    });

    it("keeps entry-level software engineering roles in all top ranks", () => {
      const ranked = rankJobs("entry level software engineer", [
        ...entryJobs,
        ...excludedJobs,
      ]);

      const topTitles = ranked.slice(0, entryJobs.length).map((result) => result.job.title);

      for (const job of entryJobs) {
        expect(topTitles).toContain(job.title);
      }
    });

    it("supports other entry-level title variants without relying on one seed title", () => {
      const variantEntryJobs = [
        mockJob({
          title: "Associate Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
        mockJob({
          title: "Junior Backend Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
      ];

      const ranked = rankJobs("entry level software engineer", [
        ...variantEntryJobs,
        ...excludedJobs,
      ]);

      for (const job of variantEntryJobs) {
        const variantScore = findRanked(ranked, job.title)!.score;
        const excludedScores = excludedJobs.map(
          (excludedJob) => findRanked(ranked, excludedJob.title)!.score,
        );

        expect(variantScore).toBeGreaterThan(Math.max(...excludedScores));
      }
    });
  });

  describe('"senior software engineer"', () => {
    const jobs = [
      mockJob({
        title: "Senior Software Engineer",
        description:
          "Lead complex initiatives across the core product surface and mentor other engineers.",
        roleFamily: "software_engineering",
        seniority: "senior",
        location: "San Francisco, CA",
      }),
      mockJob({
        title: "New Grad Software Engineer",
        description:
          "Join the platform team as a new graduate. You will ship features with mentorship from senior engineers.",
        roleFamily: "software_engineering",
        seniority: "entry",
        location: "San Francisco, CA",
      }),
      mockJob({
        title: "Software Engineer I",
        description:
          "Build data pipelines and customer-facing analytics tools on a collaborative engineering team.",
        roleFamily: "software_engineering",
        seniority: "entry",
        location: "Remote US",
      }),
    ];

    it("ranks Senior Software Engineer above entry-level software engineering roles", () => {
      const ranked = rankJobs("senior software engineer", jobs);
      const senior = findRanked(ranked, "Senior Software Engineer")!;
      const newGrad = findRanked(ranked, "New Grad Software Engineer")!;
      const engineerOne = findRanked(ranked, "Software Engineer I")!;

      expect(ranked[0]?.job.title).toBe("Senior Software Engineer");
      expect(senior.score).toBeGreaterThan(newGrad.score);
      expect(senior.score).toBeGreaterThan(engineerOne.score);
    });

    it("does not let entry-level job text mentioning senior outrank a Senior Software Engineer match", () => {
      const ranked = rankJobs("senior software engineer", jobs);
      const seniorIndex = ranked.findIndex(
        (result) => result.job.title === "Senior Software Engineer",
      );
      const newGradIndex = ranked.findIndex(
        (result) => result.job.title === "New Grad Software Engineer",
      );

      expect(seniorIndex).toBeGreaterThanOrEqual(0);
      expect(newGradIndex).toBeGreaterThanOrEqual(0);
      expect(seniorIndex).toBeLessThan(newGradIndex);
    });
  });

  describe('"sales engineer"', () => {
    const jobs = [
      mockJob({
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      }),
      mockJob({
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      }),
      mockJob({
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      }),
    ];

    it("ranks Sales Engineer above unrelated software engineering roles", () => {
      const ranked = rankJobs("sales engineer", jobs);
      const sales = findRanked(ranked, "Sales Engineer")!;
      const software = findRanked(ranked, "Software Engineer")!;
      const seniorSoftware = findRanked(ranked, "Senior Software Engineer")!;

      expect(ranked[0]?.job.title).toBe("Sales Engineer");
      expect(sales.score).toBeGreaterThan(software.score);
      expect(sales.score).toBeGreaterThan(seniorSoftware.score);
    });

    it("separates Sales Engineer from generic engineer token overlap", () => {
      const ranked = rankJobs("sales engineer", jobs);
      const sales = findRanked(ranked, "Sales Engineer")!;
      const bestNonSalesScore = Math.max(
        ...jobs
          .filter((job) => job.roleFamily !== "sales")
          .map((job) => findRanked(ranked, job.title)!.score),
      );

      expect(sales.score).toBeGreaterThan(bestNonSalesScore);
      expect(sales.score - bestNonSalesScore).toBeGreaterThanOrEqual(3);
    });
  });

  describe('"engineering" broad category query', () => {
    const engineeringJobs = [
      mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      }),
      mockJob({
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      }),
      mockJob({
        title: "Data Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ];

    const unrelatedJob = mockJob({
      title: "Data Analyst",
      roleFamily: "data",
      seniority: "mid",
    });

    it("includes engineering-related roles above the relevance cutoff", () => {
      const relevant = filterRelevantResults(
        rankJobs("engineering", [...engineeringJobs, unrelatedJob]),
      );
      const relevantTitles = relevant.map((result) => result.job.title);

      for (const job of engineeringJobs) {
        expect(relevantTitles).toContain(job.title);
      }
    });

    it("excludes unrelated roles like Data Analyst", () => {
      const relevant = filterRelevantResults(
        rankJobs("engineering", [...engineeringJobs, unrelatedJob]),
      );
      const analyst = findRanked(relevant, "Data Analyst");

      expect(analyst).toBeUndefined();
      expect(findRanked(rankJobs("engineering", [unrelatedJob]), "Data Analyst")!.score).toBeLessThan(
        MIN_RELEVANCE_SCORE,
      );
    });

    it("does not imply entry-level intent", () => {
      const intent = parseQueryIntent(buildQuerySearchText("engineering"));

      expect(intent.isBroadCategoryQuery).toBe(true);
      expect(intent.wantsEntryLevel).toBe(false);

      const ranked = rankJobs("engineering", engineeringJobs);
      const entryScore = findRanked(ranked, "Software Engineer I")!.score;
      const staffScore = findRanked(ranked, "Staff Engineer")!.score;
      const directorScore = findRanked(ranked, "Director of Engineering")!.score;

      expect(staffScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(directorScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(staffScore).toBeGreaterThanOrEqual(entryScore);
      expect(directorScore).toBeGreaterThanOrEqual(entryScore);
    });
  });

  describe("nonsense queries", () => {
    it("returns no relevant matches for unrelated queries", () => {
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
      ];

      expect(filterRelevantResults(rankJobs("astronaut surgeon", jobs))).toEqual([]);
    });
  });
});
