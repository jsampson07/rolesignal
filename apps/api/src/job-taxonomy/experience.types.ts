export const EXPERIENCE_CONFIDENCES = ["high", "medium", "low"] as const;

export type ExperienceConfidence = (typeof EXPERIENCE_CONFIDENCES)[number];

export type ExtractExperienceRequirementInput = {
  title: string;
  description: string | null;
};

export type ExperienceRequirement = {
  experienceMinYears: number | null;
  experienceMaxYears: number | null;
  experienceRequirementText: string | null;
  experienceConfidence: ExperienceConfidence | null;
};
