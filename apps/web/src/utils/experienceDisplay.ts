import type { JobResponse } from "../types/search.js";

export type ExperienceFields = Pick<
  JobResponse,
  | "experienceMinYears"
  | "experienceMaxYears"
  | "experienceRequirementText"
  | "experienceConfidence"
>;

export type ExperienceYearsShape =
  | { kind: "not-listed" }
  | { kind: "text-only" }
  | { kind: "exact"; years: number }
  | { kind: "min-only"; min: number }
  | { kind: "max-only"; max: number }
  | { kind: "range"; min: number; max: number };

export type ExperienceCardVariant = "early" | "mid" | "senior" | "unclear";

export type ExperienceCardBadge = {
  label: string;
  variant: ExperienceCardVariant;
};

export type ExperienceInterpretationVariant =
  | "positive"
  | "caution"
  | "strong-caution"
  | "neutral";

export type ExperienceInterpretation = {
  label: string;
  detail?: string;
  variant: ExperienceInterpretationVariant;
};

const ALIGNMENT_SIGNALS = new Set([
  "experience requirement aligns with entry-level intent",
  "experience requirement aligns with new-grad intent",
]);

const STRETCH_PENALTIES = new Set([
  "experience requirement is a possible stretch for entry-level intent",
  "experience requirement is a possible stretch for new-grad intent",
]);

const MISMATCH_PENALTIES = new Set([
  "experience requirement mismatches entry-level intent",
  "experience requirement mismatches new-grad intent",
]);

const EXPERIENCE_SIGNAL_PHRASES: Record<string, string> = {
  "experience requirement aligns with entry-level intent":
    "Listed experience aligns with your entry-level search.",
  "experience requirement aligns with new-grad intent":
    "Listed experience aligns with your new-grad search.",
  "experience requirement is a possible stretch for entry-level intent":
    "Listed experience may be a stretch for your entry-level search.",
  "experience requirement is a possible stretch for new-grad intent":
    "Listed experience may be a stretch for your new-grad search.",
  "experience requirement mismatches entry-level intent":
    "Listed experience likely exceeds your entry-level search.",
  "experience requirement mismatches new-grad intent":
    "Listed experience likely exceeds your new-grad search.",
};

function hasAnyExperienceData(job: ExperienceFields): boolean {
  return resolveExperienceYearsShape(job).kind !== "not-listed";
}

function formatYearCount(years: number): string {
  return years === 1 ? "1 year" : `${years} years`;
}

export function resolveExperienceYearsShape(job: ExperienceFields): ExperienceYearsShape {
  const minYears = job.experienceMinYears;
  const maxYears = job.experienceMaxYears;

  if (minYears == null && maxYears == null) {
    if (job.experienceRequirementText != null && job.experienceRequirementText.length > 0) {
      return { kind: "text-only" };
    }

    return { kind: "not-listed" };
  }

  if (minYears != null && maxYears != null) {
    if (minYears === maxYears) {
      return { kind: "exact", years: minYears };
    }

    return { kind: "range", min: minYears, max: maxYears };
  }

  if (minYears != null) {
    return { kind: "min-only", min: minYears };
  }

  return { kind: "max-only", max: maxYears! };
}

export function isEarlyCareerExperienceShape(shape: ExperienceYearsShape): boolean {
  switch (shape.kind) {
    case "range":
      return shape.min === 0 && shape.max <= 2;
    case "max-only":
      return shape.max <= 2;
    case "exact":
      return shape.years === 0;
    case "min-only":
      return shape.min === 0;
    default:
      return false;
  }
}

export function experienceBadgeClassName(variant: ExperienceCardVariant): string {
  return `job-badge job-badge--experience-${variant}`;
}

export function getExperienceCardBadge(job: ExperienceFields): ExperienceCardBadge | null {
  const shape = resolveExperienceYearsShape(job);

  switch (shape.kind) {
    case "not-listed":
      return null;
    case "text-only":
      return { label: "Experience unclear", variant: "unclear" };
    case "exact":
      if (shape.years >= 5) {
        return { label: `${shape.years} yrs`, variant: "senior" };
      }

      if (shape.years >= 3) {
        return { label: `${shape.years} yrs`, variant: "mid" };
      }

      if (shape.years === 0) {
        return { label: "0 yrs", variant: "early" };
      }

      return { label: `${shape.years} yrs`, variant: "unclear" };
    case "min-only":
      if (shape.min >= 5) {
        return { label: `${shape.min}+ yrs`, variant: "senior" };
      }

      if (shape.min >= 3) {
        return { label: `${shape.min}+ yrs`, variant: "mid" };
      }

      return { label: `${shape.min}+ yrs`, variant: "unclear" };
    case "max-only":
      if (shape.max <= 2) {
        return { label: "Up to 2 yrs", variant: "early" };
      }

      return { label: `Up to ${shape.max} yrs`, variant: "unclear" };
    case "range":
      if (shape.min === 0 && shape.max <= 2) {
        return { label: `${shape.min}-${shape.max} yrs`, variant: "early" };
      }

      if (shape.min >= 5) {
        return { label: `${shape.min}-${shape.max} yrs`, variant: "senior" };
      }

      if (shape.min >= 3) {
        return { label: `${shape.min}-${shape.max} yrs`, variant: "mid" };
      }

      return { label: `${shape.min}-${shape.max} yrs`, variant: "unclear" };
  }
}

export function formatExperienceYearsLabel(job: ExperienceFields): string {
  const shape = resolveExperienceYearsShape(job);

  switch (shape.kind) {
    case "not-listed":
    case "text-only":
      return "Not listed";
    case "exact":
      return formatYearCount(shape.years);
    case "min-only":
      return `${shape.min}+ years`;
    case "max-only":
      return `Up to ${formatYearCount(shape.max)}`;
    case "range":
      if (shape.min === 0) {
        return `0–${shape.max} years`;
      }

      return `${shape.min}–${shape.max} years`;
  }
}

export function getExperienceInterpretation(
  job: ExperienceFields,
  matchedSignals: string[],
  penalties: string[],
): ExperienceInterpretation {
  const alignmentSignal = matchedSignals.find((signal) => ALIGNMENT_SIGNALS.has(signal));
  if (alignmentSignal) {
    return {
      label: "Aligned",
      detail: "Based on your search.",
      variant: "positive",
    };
  }

  const mismatchPenalty = penalties.find((penalty) => MISMATCH_PENALTIES.has(penalty));
  if (mismatchPenalty) {
    return {
      label: "Likely a stretch",
      detail: "Based on your search.",
      variant: "strong-caution",
    };
  }

  const stretchPenalty = penalties.find((penalty) => STRETCH_PENALTIES.has(penalty));
  if (stretchPenalty) {
    return {
      label: "Possible stretch",
      detail: "Based on your search.",
      variant: "caution",
    };
  }

  const shape = resolveExperienceYearsShape(job);

  if (shape.kind === "not-listed") {
    return {
      label: "Not listed",
      variant: "neutral",
    };
  }

  if (shape.kind === "text-only") {
    return {
      label: "Experience unclear",
      variant: "neutral",
    };
  }

  if (isEarlyCareerExperienceShape(shape)) {
    return {
      label: "Early-career range",
      variant: "neutral",
    };
  }

  if (shape.kind === "min-only" || shape.kind === "range" || shape.kind === "exact") {
    return {
      label: "Experience listed",
      variant: "neutral",
    };
  }

  return {
    label: "Experience unclear",
    variant: "neutral",
  };
}

export function isExperienceSignalOrPenalty(value: string): boolean {
  return (
    ALIGNMENT_SIGNALS.has(value) ||
    STRETCH_PENALTIES.has(value) ||
    MISMATCH_PENALTIES.has(value)
  );
}

export function humanizeExperienceSignal(value: string): string | null {
  return EXPERIENCE_SIGNAL_PHRASES[value] ?? null;
}

export function humanizeMatchSignal(value: string): string {
  const experiencePhrase = humanizeExperienceSignal(value);
  if (experiencePhrase) {
    return experiencePhrase;
  }

  const overlapMatch = value.match(/^(?:query|title) overlap: (.+)$/);
  if (overlapMatch) {
    return `Matches on ${overlapMatch[1]}.`;
  }

  const requestedSkillMatch = value.match(/^mentions requested skill: (.+)$/);
  if (requestedSkillMatch) {
    return `Mentions requested skill: ${requestedSkillMatch[1]}.`;
  }

  const requestedSkillsMatch = value.match(/^matches requested skills: (.+)$/);
  if (requestedSkillsMatch) {
    return `Matches requested skills: ${requestedSkillsMatch[1]}.`;
  }

  const knownPhrases: Record<string, string> = {
    "exact title match": "Strong title match for your query.",
    "exact full title match": "Strong full-title match for your query.",
    "near-exact full title prefix match": "Strong full-title match for your query.",
    "base role title match": "Matches the base role title from your query.",
    "entry-level seniority": "Entry-level role aligned with your search.",
    "title indicates engineering role": "Title indicates an engineering role.",
    "title contains software engineer": "Title includes software engineer.",
    "sales role family": "Sales role family.",
    "data role family": "Data role family.",
  };

  if (knownPhrases[value]) {
    return knownPhrases[value]!;
  }

  if (value.includes("role family")) {
    return "Role family aligns with your search.";
  }

  const sentence = value.charAt(0).toUpperCase() + value.slice(1);
  return sentence.endsWith(".") ? sentence : `${sentence}.`;
}

export function experienceInterpretationClassName(
  variant: ExperienceInterpretationVariant,
): string {
  return `experience-interpretation experience-interpretation--${variant}`;
}
