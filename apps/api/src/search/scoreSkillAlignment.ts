import { MIN_RELEVANCE_SCORE } from "./relevance.js";
import type { JobForScoring, QueryIntent } from "./search.types.js";

/** Points added per requested skill matched on the job's extracted skills list. */
export const POINTS_PER_MATCHED_SKILL = 5;

/** Maximum total boost from skill alignment. */
export const MAX_SKILL_BOOST = 12;

/** Bonus when every requested skill is present on the job, applied within MAX_SKILL_BOOST. */
export const FULL_COVERAGE_BONUS = 2;

function addSignal(
  matchedSignals: string[],
  score: number,
  points: number,
  label: string,
): number {
  matchedSignals.push(label);
  return score + points;
}

function buildSkillMatchLabel(matchedSkills: readonly string[]): string {
  if (matchedSkills.length === 1) {
    return `mentions requested skill: ${matchedSkills[0]}`;
  }

  return `matches requested skills: ${matchedSkills.join(", ")}`;
}

export function applySkillAlignment(
  job: JobForScoring,
  intent: QueryIntent,
  matchedSignals: string[],
  preSkillScore: number,
  score: number,
): number {
  const requestedSkills = intent.requestedSkills;
  if (requestedSkills.length === 0) {
    return score;
  }

  if (preSkillScore < MIN_RELEVANCE_SCORE) {
    return score;
  }

  if (job.skills.length === 0) {
    return score;
  }

  const matchedSkills = requestedSkills.filter((skill) => job.skills.includes(skill));
  if (matchedSkills.length === 0) {
    return score;
  }

  let boost = matchedSkills.length * POINTS_PER_MATCHED_SKILL;
  if (matchedSkills.length === requestedSkills.length) {
    boost += FULL_COVERAGE_BONUS;
  }
  boost = Math.min(boost, MAX_SKILL_BOOST);

  return addSignal(
    matchedSignals,
    score,
    boost,
    buildSkillMatchLabel(matchedSkills),
  );
}
