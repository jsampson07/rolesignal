import { describe, expect, it } from "vitest";

import {
  applySkillAlignment,
  FULL_COVERAGE_BONUS,
  MAX_SKILL_BOOST,
  POINTS_PER_MATCHED_SKILL,
} from "../scoreSkillAlignment.js";
import { MIN_RELEVANCE_SCORE } from "../relevance.js";
import type { QueryIntent } from "../search.types.js";
import { mockJob } from "./testHelpers.js";

function baseIntent(overrides: Partial<QueryIntent> = {}): QueryIntent {
  return {
    wantsBroadEngineering: false,
    wantsExplicitSoftwareEngineerTitle: false,
    wantsSoftwareEngineering: true,
    wantsEntryLevel: false,
    wantsExplicitNewGrad: false,
    explicitlyWantsSeniorPlus: false,
    explicitlyWantsSales: false,
    wantsSeniorIc: false,
    wantsManagement: false,
    isBroadCategoryQuery: false,
    isTitleOrSeniorityOnlyQuery: false,
    explicitSeniorityTargets: [],
    requestedSkills: ["Python"],
    ...overrides,
  };
}

describe("applySkillAlignment", () => {
  it("returns the score unchanged when no skills are requested", () => {
    const job = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = MIN_RELEVANCE_SCORE;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: [] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore);
    expect(matchedSignals).toEqual([]);
  });

  it("returns the score unchanged when pre-skill score is below the relevance cutoff", () => {
    const job = mockJob({
      title: "Data Analyst",
      roleFamily: "data",
      seniority: "mid",
      skills: ["Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = MIN_RELEVANCE_SCORE - 1;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: ["Python"] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore);
    expect(matchedSignals).toEqual([]);
  });

  it("returns the score unchanged when the job has no extracted skills", () => {
    const job = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: [],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = 30;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: ["Python"] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore);
    expect(matchedSignals).toEqual([]);
  });

  it("adds points per matched skill when the job is already relevant", () => {
    const job = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = 30;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: ["Python"] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore + POINTS_PER_MATCHED_SKILL + FULL_COVERAGE_BONUS);
    expect(matchedSignals).toEqual(["mentions requested skill: Python"]);
  });

  it("uses plural signal wording for multiple matched skills", () => {
    const job = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["PostgreSQL", "Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = 30;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: ["PostgreSQL", "Python"] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(
      preSkillScore +
        2 * POINTS_PER_MATCHED_SKILL +
        FULL_COVERAGE_BONUS,
    );
    expect(matchedSignals).toEqual(["matches requested skills: PostgreSQL, Python"]);
  });

  it("caps the total skill boost at MAX_SKILL_BOOST", () => {
    const job = mockJob({
      title: "Platform Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["AWS", "Docker", "Kubernetes", "PostgreSQL", "Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = 40;
    const requestedSkills = ["AWS", "Docker", "Kubernetes", "PostgreSQL", "Python"];

    const uncappedBoost =
      requestedSkills.length * POINTS_PER_MATCHED_SKILL + FULL_COVERAGE_BONUS;
    expect(uncappedBoost).toBeGreaterThan(MAX_SKILL_BOOST);

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore + MAX_SKILL_BOOST);
    expect(matchedSignals).toEqual([
      "matches requested skills: AWS, Docker, Kubernetes, PostgreSQL, Python",
    ]);
  });

  it("does not add full-coverage bonus when only some requested skills match", () => {
    const job = mockJob({
      title: "Backend Engineer",
      roleFamily: "software_engineering",
      seniority: "mid",
      skills: ["Python"],
    });
    const matchedSignals: string[] = [];
    const preSkillScore = 30;

    const result = applySkillAlignment(
      job,
      baseIntent({ requestedSkills: ["Python", "PostgreSQL"] }),
      matchedSignals,
      preSkillScore,
      preSkillScore,
    );

    expect(result).toBe(preSkillScore + POINTS_PER_MATCHED_SKILL);
    expect(matchedSignals).toEqual(["mentions requested skill: Python"]);
  });
});
