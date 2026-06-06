import type { JobForScoring, QueryIntent } from "./search.types.js";

const ALIGNMENT_SIGNAL_ENTRY = "experience requirement aligns with entry-level intent";
const ALIGNMENT_SIGNAL_NEW_GRAD = "experience requirement aligns with new-grad intent";
const STRETCH_PENALTY_ENTRY =
  "experience requirement is a possible stretch for entry-level intent";
const STRETCH_PENALTY_NEW_GRAD =
  "experience requirement is a possible stretch for new-grad intent";
const MISMATCH_PENALTY_ENTRY = "experience requirement mismatches entry-level intent";
const MISMATCH_PENALTY_NEW_GRAD = "experience requirement mismatches new-grad intent";

const ALIGNMENT_BOOST_ENTRY = 10;
const ALIGNMENT_BOOST_NEW_GRAD = 12;
const STRETCH_PENALTY_POINTS_ENTRY = 15;
const STRETCH_PENALTY_POINTS_NEW_GRAD = 20;
const MISMATCH_PENALTY_POINTS_ENTRY = 30;
const MISMATCH_PENALTY_POINTS_NEW_GRAD = 65;

function hasStoredExperienceData(job: JobForScoring): boolean {
  return job.experienceMinYears != null || job.experienceMaxYears != null;
}

function getConfidenceWeight(confidence: string | null | undefined): number {
  if (confidence === "high") {
    return 1;
  }
  if (confidence === "medium") {
    return 1;
  }
  if (confidence === "low") {
    return 0.5;
  }

  return 0.75;
}

function isLowExperienceAlignment(job: JobForScoring): boolean {
  if (job.experienceMinYears === 0) {
    return job.experienceMaxYears == null || job.experienceMaxYears <= 2;
  }

  if (job.experienceMinYears == null && job.experienceMaxYears != null) {
    return job.experienceMaxYears <= 2;
  }

  return false;
}

function addSignal(
  matchedSignals: string[],
  score: number,
  points: number,
  label: string,
): number {
  matchedSignals.push(label);
  return score + points;
}

function addPenalty(
  penalties: string[],
  score: number,
  points: number,
  label: string,
): number {
  penalties.push(label);
  return score - points;
}

function applyWeightedAdjustment(
  matchedSignals: string[],
  penalties: string[],
  score: number,
  basePoints: number,
  label: string,
  weight: number,
  kind: "signal" | "penalty",
): number {
  const adjustedPoints = Math.round(basePoints * weight);
  if (adjustedPoints === 0) {
    return score;
  }

  if (kind === "signal") {
    return addSignal(matchedSignals, score, adjustedPoints, label);
  }

  return addPenalty(penalties, score, adjustedPoints, label);
}

export function applyExperienceAlignment(
  job: JobForScoring,
  intent: QueryIntent,
  matchedSignals: string[],
  penalties: string[],
  score: number,
): number {
  if (!intent.wantsEntryLevel || intent.explicitlyWantsSeniorPlus) {
    return score;
  }

  if (!hasStoredExperienceData(job)) {
    return score;
  }

  const weight = getConfidenceWeight(job.experienceConfidence);
  const minYears = job.experienceMinYears;

  if (isLowExperienceAlignment(job)) {
    const label = intent.wantsExplicitNewGrad
      ? ALIGNMENT_SIGNAL_NEW_GRAD
      : ALIGNMENT_SIGNAL_ENTRY;
    const basePoints = intent.wantsExplicitNewGrad
      ? ALIGNMENT_BOOST_NEW_GRAD
      : ALIGNMENT_BOOST_ENTRY;

    return applyWeightedAdjustment(
      matchedSignals,
      penalties,
      score,
      basePoints,
      label,
      weight,
      "signal",
    );
  }

  if (minYears == null) {
    return score;
  }

  if (minYears >= 5) {
    const label = intent.wantsExplicitNewGrad
      ? MISMATCH_PENALTY_NEW_GRAD
      : MISMATCH_PENALTY_ENTRY;
    const basePoints = intent.wantsExplicitNewGrad
      ? MISMATCH_PENALTY_POINTS_NEW_GRAD
      : MISMATCH_PENALTY_POINTS_ENTRY;

    return applyWeightedAdjustment(
      matchedSignals,
      penalties,
      score,
      basePoints,
      label,
      weight,
      "penalty",
    );
  }

  if (minYears >= 3) {
    const label = intent.wantsExplicitNewGrad
      ? STRETCH_PENALTY_NEW_GRAD
      : STRETCH_PENALTY_ENTRY;
    const basePoints = intent.wantsExplicitNewGrad
      ? STRETCH_PENALTY_POINTS_NEW_GRAD
      : STRETCH_PENALTY_POINTS_ENTRY;

    return applyWeightedAdjustment(
      matchedSignals,
      penalties,
      score,
      basePoints,
      label,
      weight,
      "penalty",
    );
  }

  return score;
}
