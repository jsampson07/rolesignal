import type { ExperienceConfidence } from "./experience.types.js";
import { extractExperienceRequirement } from "./extract-experience-requirement.js";
import { extractJobSkills } from "./extract-job-skills.js";

export type JobTaxonomyFields = {
  skills: string[];
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: ExperienceConfidence | null;
};

export type ExtractJobTaxonomyInput = {
  title: string;
  description: string | null;
};

export type JobTaxonomySource = {
  title: string;
  description: string | null;
  skills: string[];
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: string | null;
};

export function extractJobTaxonomyFields(
  input: ExtractJobTaxonomyInput,
): JobTaxonomyFields {
  const experience = extractExperienceRequirement({
    title: input.title,
    description: input.description,
  });

  return {
    skills: extractJobSkills({
      title: input.title,
      description: input.description,
    }),
    experienceMinYears: experience.experienceMinYears,
    experienceMaxYears: experience.experienceMaxYears,
    experienceRequirementText: experience.experienceRequirementText,
    experienceConfidence: experience.experienceConfidence,
  };
}

export function isJobTaxonomyIncomplete(job: JobTaxonomySource): boolean {
  if (job.skills.length === 0) {
    return true;
  }

  return (
    job.experienceMinYears === null &&
    job.experienceMaxYears === null &&
    job.experienceRequirementText === null &&
    job.experienceConfidence === null
  );
}

function skillsEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }

  return true;
}

export function jobTaxonomyFieldsEqual(
  stored: JobTaxonomySource,
  extracted: JobTaxonomyFields,
): boolean {
  return (
    skillsEqual(stored.skills, extracted.skills) &&
    stored.experienceMinYears === extracted.experienceMinYears &&
    stored.experienceMaxYears === extracted.experienceMaxYears &&
    stored.experienceRequirementText === extracted.experienceRequirementText &&
    stored.experienceConfidence === extracted.experienceConfidence
  );
}

export function hasUsableTaxonomySourceText(job: {
  title: string;
  description: string | null;
}): boolean {
  if (job.title.trim().length > 0) {
    return true;
  }

  return (job.description?.trim().length ?? 0) > 0;
}
