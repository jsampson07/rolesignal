import { describe, expect, it } from "vitest";

import { normalizeIngestedJobTaxonomy } from "../../job-taxonomy/normalize-ingested-job-taxonomy.js";
import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import { scoreJob } from "../scoreJob.js";
import { filterRelevantResults, MIN_RELEVANCE_SCORE } from "../relevance.js";
import { findRanked, mockJob, rankJobs, rankJobsDetailed } from "./testHelpers.js";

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

    it("ranks explicit entry-oriented SWE titles above inferred Backend Engineer I", () => {
      const explicitEntryJob = mockJob({
        title: "Early Career Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      });
      const inferredEntryJob = mockJob({
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      });

      const ranked = rankJobs("entry level software engineer", [
        explicitEntryJob,
        inferredEntryJob,
      ]);
      const explicitScore = findRanked(ranked, "Early Career Software Engineer")!.score;
      const inferredScore = findRanked(ranked, "Backend Engineer I")!.score;

      expect(explicitScore).toBeGreaterThan(inferredScore);
      expect(inferredScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
    });

    it("excludes Expert Engineer with internship commitment from entry-level software engineer results", () => {
      const taxonomy = normalizeIngestedJobTaxonomy({
        title: "Expert Engineer",
        employmentType: "internship",
      });

      expect(taxonomy.seniority).not.toBe("entry");

      const job = mockJob({
        title: "Expert Engineer",
        roleFamily: taxonomy.roleFamily,
        seniority: taxonomy.seniority,
      });
      const normalizedQuery = buildQuerySearchText("entry level software engineer");
      const scoring = scoreJob(normalizedQuery, job);

      expect(scoring.matchedSignals).not.toContain("entry-level seniority");
      expect(scoring.score).toBeLessThan(MIN_RELEVANCE_SCORE);
      expect(filterRelevantResults([{ job, score: scoring.score }])).toEqual([]);
    });
  });

  describe("entry-intent software engineering query variants", () => {
    const backendEngineerOne = mockJob({
      title: "Backend Engineer I",
      roleFamily: "software_engineering",
      seniority: "entry",
    });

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
        title: "Principal Engineer",
        roleFamily: "software_engineering",
        seniority: "principal",
      }),
      mockJob({
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      }),
      mockJob({
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      }),
    ];

    it.each([
      {
        query: "entry level software engineer",
        explicitTitle: "Early Career Software Engineer",
      },
      {
        query: "new grad software engineer",
        explicitTitle: "New Grad Software Engineer",
      },
      {
        query: "early career software engineer",
        explicitTitle: "Early Career Software Engineer",
      },
    ])(
      'ranks explicit entry title above Backend Engineer I for "$query"',
      ({ query, explicitTitle }) => {
        const explicitEntryJob = mockJob({
          title: explicitTitle,
          roleFamily: "software_engineering",
          seniority: "entry",
        });

        const ranked = rankJobs(query, [explicitEntryJob, backendEngineerOne]);
        const explicitScore = findRanked(ranked, explicitTitle)!.score;
        const inferredScore = findRanked(ranked, "Backend Engineer I")!.score;

        expect(explicitScore).toBeGreaterThan(inferredScore);
      },
    );

    it.each([
      "entry level software engineer",
      "new grad software engineer",
      "early career software engineer",
    ])("keeps Backend Engineer I relevant for %s", (query) => {
      const relevant = filterRelevantResults(
        rankJobs(query, [backendEngineerOne, ...excludedJobs]),
      );

      expect(relevant.map((result) => result.job.title)).toContain("Backend Engineer I");
    });

    it.each([
      "entry level software engineer",
      "new grad software engineer",
      "early career software engineer",
    ])("filters senior-plus roles for %s", (query) => {
      const relevant = filterRelevantResults(
        rankJobs(query, [backendEngineerOne, ...excludedJobs]),
      );
      const relevantTitles = relevant.map((result) => result.job.title);

      for (const job of excludedJobs) {
        expect(relevantTitles).not.toContain(job.title);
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

  describe('"director" title/seniority query', () => {
    const staffDescription =
      "Set technical direction for analytics infrastructure and partner with directors on roadmap planning.";

    const jobs = [
      mockJob({
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      }),
      mockJob({
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      }),
      mockJob({
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        description: staffDescription,
      }),
      mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ];

    it("includes Director of Engineering above the relevance cutoff", () => {
      const relevant = filterRelevantResults(rankJobs("director", jobs));
      const director = findRanked(relevant, "Director of Engineering");

      expect(director).toBeDefined();
      expect(director!.score).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
    });

    it("ranks Director of Engineering above manager, staff, and entry roles", () => {
      const ranked = rankJobs("director", jobs);
      const director = findRanked(ranked, "Director of Engineering")!;
      const manager = findRanked(ranked, "Engineering Manager")!;
      const staff = findRanked(ranked, "Staff Engineer")!;
      const entry = findRanked(ranked, "Software Engineer I")!;

      expect(director.score).toBeGreaterThan(manager.score);
      expect(director.score).toBeGreaterThan(staff.score);
      expect(director.score).toBeGreaterThan(entry.score);
    });

    it("does not boost Staff Engineer from description-only director mentions", () => {
      const ranked = rankJobs("director", jobs);
      const staff = findRanked(ranked, "Staff Engineer")!;

      expect(staff.score).toBeLessThan(MIN_RELEVANCE_SCORE);
    });
  });

  describe('"entry level" title/seniority query', () => {
    const explicitEntryJobs = [
      mockJob({
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Early Career Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Early Talent Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Entry Level Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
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
      mockJob({
        title: "University Graduate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ];

    const genericEntryJob = mockJob({
      title: "Software Engineer I",
      roleFamily: "software_engineering",
      seniority: "entry",
    });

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
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      }),
    ];

    it("prioritizes explicit entry-oriented titles above generic Software Engineer I", () => {
      const ranked = rankJobs("entry level", [
        ...explicitEntryJobs,
        genericEntryJob,
      ]);
      const genericScore = findRanked(ranked, "Software Engineer I")!.score;

      for (const job of explicitEntryJobs) {
        const explicitScore = findRanked(ranked, job.title)!.score;
        expect(explicitScore).toBeGreaterThan(genericScore);
      }
    });

    it("keeps senior, staff, and director roles below the relevance cutoff", () => {
      const relevant = filterRelevantResults(
        rankJobs("entry level", [...explicitEntryJobs, genericEntryJob, ...excludedJobs]),
      );
      const relevantTitles = relevant.map((result) => result.job.title);

      for (const job of excludedJobs) {
        expect(relevantTitles).not.toContain(job.title);
      }
    });
  });

  describe("title closeness ranking", () => {
    it('ranks exact "Staff Engineer" above "Staff Software Engineer"', () => {
      const jobs = [
        mockJob({
          title: "Staff Software Engineer",
          roleFamily: "software_engineering",
          seniority: "staff",
        }),
        mockJob({
          title: "Staff Engineer",
          roleFamily: "software_engineering",
          seniority: "staff",
        }),
      ];

      const ranked = rankJobs("Staff Engineer", jobs);

      expect(ranked[0]?.job.title).toBe("Staff Engineer");
      expect(findRanked(ranked, "Staff Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Staff Software Engineer")!.score,
      );
    });

    it('ranks exact "Staff Software Engineer" above "Staff Engineer"', () => {
      const jobs = [
        mockJob({
          title: "Staff Engineer",
          roleFamily: "software_engineering",
          seniority: "staff",
        }),
        mockJob({
          title: "Staff Software Engineer",
          roleFamily: "software_engineering",
          seniority: "staff",
        }),
      ];

      const ranked = rankJobs("Staff Software Engineer", jobs);

      expect(ranked[0]?.job.title).toBe("Staff Software Engineer");
      expect(findRanked(ranked, "Staff Software Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Staff Engineer")!.score,
      );
    });

    it('ranks "Backend Engineer I" above generic software engineer roles for "Backend Engineer"', () => {
      const jobs = [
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
        mockJob({
          title: "Backend Engineer I",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
      ];

      const ranked = rankJobs("Backend Engineer", jobs);
      const backendOne = findRanked(ranked, "Backend Engineer I")!;
      const software = findRanked(ranked, "Software Engineer")!;
      const seniorSoftware = findRanked(ranked, "Senior Software Engineer")!;

      expect(ranked[0]?.job.title).toBe("Backend Engineer I");
      expect(backendOne.score).toBeGreaterThan(software.score);
      expect(backendOne.score).toBeGreaterThan(seniorSoftware.score);
    });

    it('ranks exact "Entry Level Software Engineer" first for "entry level software engineer"', () => {
      const jobs = [
        mockJob({
          title: "Backend Engineer I",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
        mockJob({
          title: "Early Career Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
        mockJob({
          title: "Entry Level Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
      ];

      const ranked = rankJobs("entry level software engineer", jobs);

      expect(ranked[0]?.job.title).toBe("Entry Level Software Engineer");
    });
  });

  describe("ingested taxonomy compound-query regressions", () => {
    const entryLevelSweQueries = [
      "entry level software engineer",
      "software engineer entry level",
    ] as const;

    const strongEntryJobs = [
      mockJob({
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Software Engineer, Intern",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
      mockJob({
        title: "Entry Level Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      }),
    ];

    const genericMidSweJobs = [
      mockJob({
        title: "Software Engineer IC-02",
        roleFamily: "software_engineering",
        seniority: "mid",
      }),
      mockJob({
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      }),
      mockJob({
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      }),
    ];

    it.each(entryLevelSweQueries)(
      "ranks entry/new-grad/intern SWE roles above generic mid SWE roles for %s",
      (query) => {
        const ranked = rankJobs(query, [...strongEntryJobs, ...genericMidSweJobs]);

        const entryScores = strongEntryJobs.map(
          (job) => findRanked(ranked, job.title)!.score,
        );
        const midScores = genericMidSweJobs.map(
          (job) => findRanked(ranked, job.title)!.score,
        );

        expect(Math.min(...entryScores)).toBeGreaterThan(Math.max(...midScores));
      },
    );

    it.each(entryLevelSweQueries)(
      "treats Software Engineer, Intern as a strong entry-level SWE match for %s",
      (query) => {
        const relevant = filterRelevantResults(
          rankJobs(query, [
            mockJob({
              title: "Software Engineer, Intern",
              roleFamily: "software_engineering",
              seniority: "entry",
            }),
            mockJob({
              title: "Software Engineer IC-02",
              roleFamily: "software_engineering",
              seniority: "mid",
            }),
          ]),
        );

        const intern = findRanked(relevant, "Software Engineer, Intern");
        const ic02 = findRanked(relevant, "Software Engineer IC-02");

        expect(intern).toBeDefined();
        expect(intern!.score).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
        expect(ic02).toBeUndefined();
      },
    );

    it.each(entryLevelSweQueries)(
      "does not treat Software Engineer IC-02 as a strong entry-level match for %s",
      (query) => {
        const ranked = rankJobs(query, [
          mockJob({
            title: "Software Engineer IC-02",
            roleFamily: "software_engineering",
            seniority: "mid",
          }),
          ...strongEntryJobs,
        ]);
        const ic02 = findRanked(ranked, "Software Engineer IC-02")!;

        expect(filterRelevantResults([ic02])).toEqual([]);
        for (const job of strongEntryJobs) {
          expect(findRanked(ranked, job.title)!.score).toBeGreaterThan(ic02.score);
        }
      },
    );

    it("does not let plain Software Engineer outrank entry roles for software engineer entry level", () => {
      const ranked = rankJobs("software engineer entry level", [
        ...strongEntryJobs,
        mockJob({
          title: "Software Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
      ]);
      const plainScore = findRanked(ranked, "Software Engineer")!.score;

      for (const job of strongEntryJobs) {
        expect(findRanked(ranked, job.title)!.score).toBeGreaterThan(plainScore);
      }
      expect(filterRelevantResults([{ score: plainScore, job: ranked[0]!.job }])).toEqual([]);
    });

    it("filters the same generic mid SWE titles for both entry-level SWE query orders", () => {
      const jobs = [...strongEntryJobs, ...genericMidSweJobs];
      const canonicalRelevant = filterRelevantResults(
        rankJobs("entry level software engineer", jobs),
      ).map((result) => result.job.title);
      const reversedRelevant = filterRelevantResults(
        rankJobs("software engineer entry level", jobs),
      ).map((result) => result.job.title);

      expect(reversedRelevant).toEqual(canonicalRelevant);
      for (const job of genericMidSweJobs) {
        expect(canonicalRelevant).not.toContain(job.title);
        expect(reversedRelevant).not.toContain(job.title);
      }
    });

    it("still treats Software Engineer I as entry-aligned for entry-level SWE queries", () => {
      const engineerOne = mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      });

      for (const query of entryLevelSweQueries) {
        const relevant = filterRelevantResults(rankJobs(query, [engineerOne]));
        expect(relevant.map((result) => result.job.title)).toContain("Software Engineer I");
      }
    });

    it("ranks Director of Engineering above generic IC engineering roles for director engineer", () => {
      const directorQuery = "director engineer";
      const ranked = rankJobs(directorQuery, [
        mockJob({
          title: "Director of Engineering",
          roleFamily: "engineering_management",
          seniority: "director",
        }),
        mockJob({
          title: "Full Stack Engineer, Ecosystem",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
        mockJob({
          title: "Full Stack Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
      ]);

      const director = findRanked(ranked, "Director of Engineering")!;
      const ecosystem = findRanked(ranked, "Full Stack Engineer, Ecosystem")!;
      const fullStack = findRanked(ranked, "Full Stack Engineer")!;

      expect(director.score).toBeGreaterThan(ecosystem.score);
      expect(director.score).toBeGreaterThan(fullStack.score);
    });

    it("does not treat Full Stack Engineer, Ecosystem as a strong director engineer match", () => {
      const relevant = filterRelevantResults(
        rankJobs("director engineer", [
          mockJob({
            title: "Director of Engineering",
            roleFamily: "engineering_management",
            seniority: "director",
          }),
          mockJob({
            title: "Full Stack Engineer, Ecosystem",
            roleFamily: "software_engineering",
            seniority: "mid",
          }),
        ]),
      );

      expect(findRanked(relevant, "Director of Engineering")).toBeDefined();
      expect(findRanked(relevant, "Full Stack Engineer, Ecosystem")).toBeUndefined();
    });
  });

  describe("experience-aware entry-level ranking", () => {
    it("ranks exact associate title above software engineer i even when the latter has stronger experience alignment", () => {
      const ranked = rankJobs("associate software engineer", [
        mockJob({
          title: "Associate Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
        mockJob({
          title: "Software Engineer I",
          roleFamily: "software_engineering",
          seniority: "entry",
          experienceMinYears: 0,
          experienceMaxYears: 2,
          experienceConfidence: "high",
        }),
        mockJob({
          title: "Associate Product Manager",
          roleFamily: null,
          seniority: "entry",
        }),
      ]);

      const associate = findRanked(ranked, "Associate Software Engineer")!;
      const engineerOne = findRanked(ranked, "Software Engineer I")!;
      const productManager = findRanked(ranked, "Associate Product Manager")!;

      expect(associate.score).toBeGreaterThan(engineerOne.score);
      expect(associate.score).toBeGreaterThan(productManager.score);
    });

    it("scores unknown experience above a 3+ year stretch for the same associate title", () => {
      const query = buildQuerySearchText("associate software engineer");
      const unknownExperience = scoreJob(
        query,
        mockJob({
          title: "Associate Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
        }),
      );
      const stretchExperience = scoreJob(
        query,
        mockJob({
          title: "Associate Software Engineer",
          roleFamily: "software_engineering",
          seniority: "entry",
          experienceMinYears: 3,
          experienceConfidence: "high",
        }),
      );

      expect(unknownExperience.score).toBeGreaterThan(stretchExperience.score);
      expect(stretchExperience.penalties).toContain(
        "experience requirement is a possible stretch for entry-level intent",
      );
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

  describe("query title specificity ranking", () => {
    const midBackendJob = (title: string, skills: string[] = []) =>
      mockJob({
        title,
        roleFamily: "software_engineering",
        seniority: "mid",
        skills,
      });

    it("preserves direct backend title advantage when a non-title token is present", () => {
      const ranked = rankJobsDetailed("backend engineer python", [
        midBackendJob("Senior Backend Software Engineer - Product Analytics"),
        midBackendJob("Backend Engineer, Billing/Tax", ["Python"]),
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Backend Engineer", ["Python"]),
      ]);

      const directBilling = findRanked(ranked, "Backend Engineer, Billing/Tax")!;
      const directPlain = findRanked(ranked, "Backend Engineer")!;
      const softwareVariant = findRanked(ranked, "Backend Software Engineer")!;
      const seniorSoftware = findRanked(
        ranked,
        "Senior Backend Software Engineer - Product Analytics",
      )!;

      expect(directPlain.score).toBeGreaterThan(softwareVariant.score);
      expect(directBilling.score).toBeGreaterThan(seniorSoftware.score);
      expect(directBilling.matchedSignals).not.toContain("title contains software engineer");
      expect(seniorSoftware.matchedSignals).not.toContain("title contains software engineer");
    });

    it('ranks "Backend Engineer" above "Backend Software Engineer" for "backend engineer"', () => {
      const ranked = rankJobs("backend engineer", [
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Backend Engineer"),
      ]);

      expect(findRanked(ranked, "Backend Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Backend Software Engineer")!.score,
      );
    });

    it('ranks "Frontend Engineer" above "Frontend Software Engineer" for "frontend engineer"', () => {
      const ranked = rankJobs("frontend engineer", [
        mockJob({
          title: "Frontend Software Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
        mockJob({
          title: "Frontend Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
      ]);

      expect(findRanked(ranked, "Frontend Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Frontend Software Engineer")!.score,
      );
    });

    it('keeps "Data Engineer" above generic "Software Engineer" for "data engineer"', () => {
      const ranked = rankJobsDetailed("data engineer", [
        mockJob({
          title: "Software Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
        mockJob({
          title: "Data Engineer",
          roleFamily: "data",
          seniority: "mid",
        }),
      ]);

      const data = findRanked(ranked, "Data Engineer")!;
      const software = findRanked(ranked, "Software Engineer")!;

      expect(data.score).toBeGreaterThan(software.score);
      expect(software.matchedSignals).not.toContain("title contains software engineer");
    });

    it('still applies explicit software-engineer title behavior for "software engineer"', () => {
      const ranked = rankJobsDetailed("software engineer", [
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Software Engineer"),
      ]);

      const software = findRanked(ranked, "Software Engineer")!;
      const backendSoftware = findRanked(ranked, "Backend Software Engineer")!;

      expect(software.score).toBeGreaterThan(backendSoftware.score);
      expect(software.matchedSignals).toContain("title contains software engineer");
    });

    it('still ranks "Backend Software Engineer" strongly for "backend software engineer"', () => {
      const ranked = rankJobsDetailed("backend software engineer", [
        midBackendJob("Backend Engineer"),
        midBackendJob("Backend Software Engineer"),
      ]);

      const backendSoftware = findRanked(ranked, "Backend Software Engineer")!;

      expect(backendSoftware.score).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(backendSoftware.matchedSignals).toContain("title contains software engineer");
      expect(findRanked(ranked, "Backend Software Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Backend Engineer")!.score,
      );
    });

    it('does not emit "title contains software engineer" for "backend engineer" queries', () => {
      const ranked = rankJobsDetailed("backend engineer", [
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Senior Backend Software Engineer - Product Analytics"),
      ]);

      for (const result of ranked) {
        expect(result.matchedSignals).not.toContain("title contains software engineer");
      }
    });
  });

  describe("full-title specificity ranking", () => {
    const midBackendJob = (title: string) =>
      mockJob({
        title,
        roleFamily: "software_engineering",
        seniority: "mid",
      });

    it("ranks specialized backend title above plain Backend Engineer for AI Security query", () => {
      const ranked = rankJobsDetailed("Backend Engineer, AI Security", [
        midBackendJob("Backend Engineer"),
        midBackendJob("Backend Engineer - AI Security"),
      ]);

      const specialized = findRanked(ranked, "Backend Engineer - AI Security")!;
      const plain = findRanked(ranked, "Backend Engineer")!;

      expect(specialized.score).toBeGreaterThan(plain.score);
      expect(specialized.matchedSignals).toContain("exact full title match");
      expect(plain.matchedSignals).toContain("base role title match");
      expect(plain.matchedSignals).not.toContain("exact title match");
    });

    it("ranks exact senior full title above plain Senior Software Engineer", () => {
      const ranked = rankJobsDetailed(
        "Senior Software Engineer - AI Code Gen - Agent Engineer",
        [
          mockJob({
            title: "Senior Software Engineer",
            roleFamily: "software_engineering",
            seniority: "senior",
          }),
          mockJob({
            title: "Senior Software Engineer - AI Code Gen - Agent Engineer",
            roleFamily: "software_engineering",
            seniority: "senior",
          }),
        ],
      );

      const fullTitle = findRanked(
        ranked,
        "Senior Software Engineer - AI Code Gen - Agent Engineer",
      )!;
      const plain = findRanked(ranked, "Senior Software Engineer")!;

      expect(fullTitle.score).toBeGreaterThan(plain.score);
      expect(fullTitle.matchedSignals).toContain("exact full title match");
      expect(plain.matchedSignals).toContain("base role title match");
    });

    it("ranks Backend Engineer - Payments above plain Backend Engineer", () => {
      const ranked = rankJobsDetailed("Backend Engineer, Payments", [
        midBackendJob("Backend Engineer"),
        midBackendJob("Backend Engineer - Payments"),
      ]);

      expect(findRanked(ranked, "Backend Engineer - Payments")!.score).toBeGreaterThan(
        findRanked(ranked, "Backend Engineer")!.score,
      );
    });

    it("ranks Frontend Engineer - Design Systems above plain Frontend Engineer", () => {
      const ranked = rankJobsDetailed("Frontend Engineer - Design Systems", [
        mockJob({
          title: "Frontend Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
        mockJob({
          title: "Frontend Engineer - Design Systems",
          roleFamily: "software_engineering",
          seniority: "mid",
        }),
      ]);

      expect(
        findRanked(ranked, "Frontend Engineer - Design Systems")!.score,
      ).toBeGreaterThan(findRanked(ranked, "Frontend Engineer")!.score);
    });

    it("still prefers Backend Engineer over Backend Software Engineer for backend engineer", () => {
      const ranked = rankJobs("backend engineer", [
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Backend Engineer"),
      ]);

      expect(findRanked(ranked, "Backend Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Backend Software Engineer")!.score,
      );
    });

    it("still applies explicit software-engineer title behavior for software engineer", () => {
      const ranked = rankJobsDetailed("software engineer", [
        midBackendJob("Backend Software Engineer"),
        midBackendJob("Software Engineer"),
      ]);

      expect(findRanked(ranked, "Software Engineer")!.matchedSignals).toContain(
        "title contains software engineer",
      );
    });

    it("still preserves direct title advantage for backend engineer python", () => {
      const ranked = rankJobsDetailed("backend engineer python", [
        midBackendJob("Backend Software Engineer"),
        mockJob({
          title: "Backend Engineer",
          roleFamily: "software_engineering",
          seniority: "mid",
          skills: ["Python"],
        }),
      ]);

      expect(findRanked(ranked, "Backend Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Backend Software Engineer")!.score,
      );
    });
  });

  describe("exact title match score calibration", () => {
    const midSweJob = (title: string, seniority = "mid") =>
      mockJob({
        title,
        roleFamily: "software_engineering",
        seniority,
      });

    it.each([
      { query: "Backend Engineer", title: "Backend Engineer" },
      { query: "Software Engineer", title: "Software Engineer" },
      {
        query: "Senior Software Engineer",
        title: "Senior Software Engineer",
        seniority: "senior",
      },
      {
        query: "Backend Engineer, AI Security",
        title: "Backend Engineer - AI Security",
      },
    ])(
      "scores normalized exact title match at 100 for $query",
      ({ query, title, seniority = "mid" }) => {
        const [result] = rankJobsDetailed(query, [midSweJob(title, seniority)]);

        expect(result!.score).toBe(100);
        expect(
          result!.matchedSignals.some(
            (signal) =>
              signal === "exact title match" || signal === "exact full title match",
          ),
        ).toBe(true);
      },
    );

    it.each([
      {
        query: "Backend Engineer",
        title: "Backend Software Engineer",
      },
      {
        query: "Backend Engineer, AI Security",
        title: "Backend Engineer",
      },
      {
        query: "Software Engineer",
        title: "Senior Software Engineer",
        seniority: "senior",
      },
      {
        query: "engineer",
        title: "Software Engineer",
      },
      {
        query: "software",
        title: "Software Engineer",
      },
    ])(
      "does not score non-exact matches at 100 for $query vs $title",
      ({ query, title, seniority = "mid" }) => {
        const [result] = rankJobsDetailed(query, [midSweJob(title, seniority)]);

        expect(result!.score).toBeLessThan(100);
      },
    );
  });

  describe("skill-aware ranking", () => {
    const backendWithoutSkills = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: [],
    });

    const backendWithPython = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["Python"],
    });

    const backendWithPythonAndPostgres = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["PostgreSQL", "Python"],
    });

    it("ranks jobs with more matching extracted skills above similar relevant jobs", () => {
      const ranked = rankJobs("backend python postgres", [
        backendWithoutSkills,
        backendWithPython,
        backendWithPythonAndPostgres,
      ]);

      const withoutScore = ranked.find((result) => result.job === backendWithoutSkills)!.score;
      const withPythonScore = ranked.find((result) => result.job === backendWithPython)!.score;
      const withBothScore = ranked.find(
        (result) => result.job === backendWithPythonAndPostgres,
      )!.score;

      expect(withoutScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(withBothScore).toBeGreaterThan(withPythonScore);
      expect(withPythonScore).toBeGreaterThan(withoutScore);
    });

    it("maps postgres query alias to PostgreSQL skills on relevant jobs", () => {
      const postgresOnlyJob = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["PostgreSQL"],
      });
      const noPostgresJob = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["Python"],
      });

      const ranked = rankJobs("backend postgres", [noPostgresJob, postgresOnlyJob]);
      const postgresScore = ranked.find((result) => result.job === postgresOnlyJob)!.score;
      const pythonOnlyScore = ranked.find((result) => result.job === noPostgresJob)!.score;

      expect(postgresScore).toBeGreaterThan(pythonOnlyScore);
    });

    it("does not rescue unrelated roles that mention a requested skill", () => {
      const dataAnalyst = mockJob({
        title: "Data Analyst",
        roleFamily: "data",
        seniority: "mid",
        skills: ["Python"],
      });
      const backendEngineer = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: [],
      });

      const ranked = rankJobs("backend python", [dataAnalyst, backendEngineer]);
      const relevant = filterRelevantResults(ranked);

      expect(findRanked(relevant, "Data Analyst")).toBeUndefined();
      expect(findRanked(relevant, "Backend Engineer")).toBeDefined();
    });

    it("does not let skill matches surface senior roles for entry-level queries", () => {
      const entryWithoutSkills = mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: [],
      });
      const entryWithPython = mockJob({
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python"],
      });
      const seniorWithPython = mockJob({
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
        skills: ["Python"],
      });
      const staffWithPython = mockJob({
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        skills: ["Python"],
      });
      const directorWithPython = mockJob({
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
        skills: ["Python"],
      });

      const ranked = rankJobs("entry level python engineer", [
        entryWithoutSkills,
        entryWithPython,
        seniorWithPython,
        staffWithPython,
        directorWithPython,
      ]);
      const relevant = filterRelevantResults(ranked);

      expect(findRanked(relevant, "Senior Software Engineer")).toBeUndefined();
      expect(findRanked(relevant, "Staff Engineer")).toBeUndefined();
      expect(findRanked(relevant, "Director of Engineering")).toBeUndefined();

      const entryPythonScore = ranked.find((result) => result.job === entryWithPython)!.score;
      const entryPlainScore = ranked.find((result) => result.job === entryWithoutSkills)!.score;
      expect(entryPythonScore).toBeGreaterThan(entryPlainScore);
    });

    it("does not pull jobs over the relevance cutoff using skill boosts alone", () => {
      const weakMatch = mockJob({
        title: "Data Analyst",
        roleFamily: "data",
        seniority: "mid",
        skills: ["Python", "PostgreSQL"],
      });

      const [result] = rankJobsDetailed("backend python postgres", [weakMatch]);

      expect(result!.score).toBeLessThan(MIN_RELEVANCE_SCORE);
      expect(
        result!.matchedSignals.some(
          (signal) =>
            signal.startsWith("matches requested skills:") ||
            signal.startsWith("mentions requested skill:"),
        ),
      ).toBe(false);
    });

    it("ranks relevant backend jobs with matching C++ skills above similar jobs without C++", () => {
      const withoutCpp = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: [],
      });
      const withCpp = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["C++"],
      });

      const ranked = rankJobs("backend c++", [withoutCpp, withCpp]);
      const withoutScore = ranked.find((result) => result.job === withoutCpp)!.score;
      const withCppScore = ranked.find((result) => result.job === withCpp)!.score;

      expect(withoutScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(withCppScore).toBeGreaterThan(withoutScore);
    });

    it("ranks relevant backend jobs with matching C skills above similar jobs without C", () => {
      const withoutC = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: [],
      });
      const withC = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["C"],
      });

      const ranked = rankJobs("backend c", [withoutC, withC]);
      const withoutScore = ranked.find((result) => result.job === withoutC)!.score;
      const withCScore = ranked.find((result) => result.job === withC)!.score;

      expect(withoutScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(withCScore).toBeGreaterThan(withoutScore);
    });

    it("boosts relevant backend jobs with both C-family skills for c/c++ queries", () => {
      const backendWithoutSkills = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: [],
      });
      const backendWithBoth = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["C", "C++"],
      });

      const ranked = rankJobs("backend c/c++", [
        backendWithoutSkills,
        backendWithBoth,
      ]);
      const withoutScore = ranked.find((result) => result.job === backendWithoutSkills)!.score;
      const withBothScore = ranked.find((result) => result.job === backendWithBoth)!.score;

      expect(withoutScore).toBeGreaterThanOrEqual(MIN_RELEVANCE_SCORE);
      expect(withBothScore).toBeGreaterThan(withoutScore);
    });

    it("does not rescue unrelated embedded C/C++ roles above relevant backend jobs", () => {
      const embeddedEngineer = mockJob({
        title: "Embedded Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["C", "C++"],
      });
      const backendEngineer = mockJob({
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: [],
      });

      const ranked = rankJobs("backend c/c++", [embeddedEngineer, backendEngineer]);

      expect(ranked[0]!.job.title).toBe("Backend Engineer");
      expect(findRanked(ranked, "Backend Engineer")!.score).toBeGreaterThan(
        findRanked(ranked, "Embedded Software Engineer")!.score,
      );
      expect(findRanked(filterRelevantResults(ranked), "Backend Engineer")).toBeDefined();
    });
  });
});
