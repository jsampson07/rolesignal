import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { applyExperienceAlignment } from "../scoreExperienceAlignment.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import { scoreJob } from "../scoreJob.js";
import { mockJob } from "./testHelpers.js";

function scoreWithExperience(
  query: string,
  job: ReturnType<typeof mockJob>,
): ReturnType<typeof scoreJob> {
  return scoreJob(buildQuerySearchText(query), job);
}

describe("applyExperienceAlignment", () => {
  const entryIntent = parseQueryIntent(buildQuerySearchText("entry level software engineer"));
  const newGradIntent = parseQueryIntent(buildQuerySearchText("new grad software engineer"));
  const seniorIntent = parseQueryIntent(buildQuerySearchText("senior software engineer"));

  it("returns score unchanged when query has no entry-level intent", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Senior Software Engineer",
        experienceMinYears: 5,
        experienceConfidence: "high",
      }),
      seniorIntent,
      matchedSignals,
      penalties,
      80,
    );

    expect(result).toBe(80);
    expect(matchedSignals).toEqual([]);
    expect(penalties).toEqual([]);
  });

  it("returns score unchanged when experience metadata is unknown", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({ title: "Associate Software Engineer" }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(70);
    expect(matchedSignals).toEqual([]);
    expect(penalties).toEqual([]);
  });

  it("adds alignment signal for 0-2 year requirements on entry-level intent", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Software Engineer I",
        experienceMinYears: 0,
        experienceMaxYears: 2,
        experienceConfidence: "high",
      }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(80);
    expect(matchedSignals).toContain(
      "experience requirement aligns with entry-level intent",
    );
  });

  it("adds stretch penalty for 3+ year minimum on entry-level intent", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Associate Software Engineer",
        experienceMinYears: 3,
        experienceConfidence: "high",
      }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(55);
    expect(penalties).toContain(
      "experience requirement is a possible stretch for entry-level intent",
    );
  });

  it("adds mismatch penalty for 5+ year minimum on new-grad intent", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Associate Software Engineer",
        experienceMinYears: 5,
        experienceConfidence: "high",
      }),
      newGradIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(5);
    expect(penalties).toContain("experience requirement mismatches new-grad intent");
  });

  it("treats max-only values above 2 as neutral for penalty thresholds", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Associate Software Engineer",
        experienceMinYears: null,
        experienceMaxYears: 5,
        experienceConfidence: "high",
      }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(70);
    expect(penalties).toEqual([]);
  });

  it("treats minimum-only 2+ year requirements as neutral for entry-level intent", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Associate Software Engineer",
        experienceMinYears: 2,
        experienceMaxYears: null,
        experienceConfidence: "high",
      }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(70);
    expect(matchedSignals).toEqual([]);
    expect(penalties).toEqual([]);
  });

  it("supports positive alignment when only max years is at most 2", () => {
    const matchedSignals: string[] = [];
    const penalties: string[] = [];

    const result = applyExperienceAlignment(
      mockJob({
        title: "Software Engineer I",
        experienceMinYears: null,
        experienceMaxYears: 2,
        experienceConfidence: "high",
      }),
      entryIntent,
      matchedSignals,
      penalties,
      70,
    );

    expect(result).toBe(80);
    expect(matchedSignals).toContain(
      "experience requirement aligns with entry-level intent",
    );
  });
});

describe("experience alignment in scoreJob", () => {
  it("boosts the same title when 0-2 years are stored versus unknown experience", () => {
    const baseJob = mockJob({
      title: "Associate Software Engineer",
      roleFamily: "software_engineering",
      seniority: "entry",
    });
    const alignedJob = mockJob({
      title: "Associate Software Engineer",
      roleFamily: "software_engineering",
      seniority: "entry",
      experienceMinYears: 0,
      experienceMaxYears: 2,
      experienceConfidence: "high",
    });

    const unknownScore = scoreWithExperience("entry level software engineer", baseJob).score;
    const alignedScore = scoreWithExperience("entry level software engineer", alignedJob).score;

    expect(alignedScore).toBeGreaterThan(unknownScore);
    expect(
      scoreWithExperience("entry level software engineer", alignedJob).matchedSignals,
    ).toContain("experience requirement aligns with entry-level intent");
  });

  it("does not penalize senior roles with 5+ year requirements for senior queries", () => {
    const seniorJob = mockJob({
      title: "Senior Software Engineer",
      roleFamily: "software_engineering",
      seniority: "senior",
      experienceMinYears: 5,
      experienceConfidence: "high",
    });

    const result = scoreWithExperience("senior software engineer", seniorJob);

    expect(result.penalties).not.toContain("experience requirement mismatches entry-level intent");
    expect(result.penalties).not.toContain("experience requirement mismatches new-grad intent");
    expect(result.penalties).not.toContain(
      "experience requirement is a possible stretch for entry-level intent",
    );
  });
});
