import { normalizeText } from "./normalize.js";
import type { JobForScoring } from "./search.types.js";
import { detectClearSoftwareEngineeringSpecialization } from "./softwareSpecializationAlignment.js";

export type RoleFamilyConflict = {
  label: string;
};

const SWE_TITLE_PHRASES = [
  "software engineer",
  "software engineering",
  "graduate software engineer",
  "university graduate software engineer",
  "backend engineer",
  "frontend engineer",
  "front end engineer",
  "full stack engineer",
  "fullstack engineer",
  "platform engineer",
  "site reliability engineer",
  "infrastructure engineer",
  "security engineer",
  "devops engineer",
  "developer",
] as const;

type ConflictPattern = {
  phrase: string;
  label: string;
};

const ROLE_FAMILY_CONFLICT_PATTERNS: readonly ConflictPattern[] = [
  { phrase: "customer success", label: "customer success" },
  { phrase: "customer support engineer", label: "support engineering" },
  { phrase: "technical support engineer", label: "support engineering" },
  { phrase: "support engineer", label: "support engineering" },
  { phrase: "sales engineer", label: "sales engineering" },
  { phrase: "solutions engineer", label: "solutions engineering" },
  { phrase: "pre sales", label: "sales engineering" },
  { phrase: "presales", label: "sales engineering" },
  { phrase: "mechanical engineer", label: "non-software engineering discipline" },
  { phrase: "electrical engineer", label: "non-software engineering discipline" },
  { phrase: "civil engineer", label: "non-software engineering discipline" },
  { phrase: "chemical engineer", label: "non-software engineering discipline" },
  { phrase: "aerospace engineer", label: "non-software engineering discipline" },
  { phrase: "hardware engineer", label: "non-software engineering discipline" },
  { phrase: "associate product manager", label: "product management" },
].sort((left, right) => right.phrase.length - left.phrase.length);

function titleContainsPhrase(normalizedTitle: string, phrase: string): boolean {
  const index = normalizedTitle.indexOf(phrase);
  if (index === -1) {
    return false;
  }

  const hasWordBoundaryBefore = index === 0 || normalizedTitle[index - 1] === " ";
  const afterIndex = index + phrase.length;
  const hasWordBoundaryAfter =
    afterIndex === normalizedTitle.length || normalizedTitle[afterIndex] === " ";

  return hasWordBoundaryBefore && hasWordBoundaryAfter;
}

const AMBIGUOUS_SWE_TITLE_PATTERNS = [
  /\bengineer i\b/,
  /\bengineer 1\b/,
  /\bengineering intern\b/,
  /\bbackend intern\b/,
  /\bfrontend intern\b/,
  /\bmember of technical staff\b/,
  /\btechnology analyst\b/,
] as const;

const SWE_CORROBORATION_DESCRIPTION_PHRASES = [
  "software engineer",
  "software engineering",
  "software development",
  "computer science",
  "programming",
  "backend engineer",
  "frontend engineer",
  "full stack",
  "fullstack",
  "web application",
  "distributed systems",
] as const;

const SWE_CORROBORATION_SKILL_TERMS = [
  "python",
  "java",
  "javascript",
  "typescript",
  "react",
  "node.js",
  "nodejs",
  "go",
  "golang",
  "c++",
  "kotlin",
  "postgresql",
  "aws",
] as const;

function hasAmbiguousSoftwareEngineeringTitle(normalizedTitle: string): boolean {
  return AMBIGUOUS_SWE_TITLE_PATTERNS.some((pattern) => pattern.test(normalizedTitle));
}

function hasCorroboratingSoftwareEngineeringEvidence(job: JobForScoring): boolean {
  if (job.roleFamily !== "software_engineering") {
    return false;
  }

  const normalizedDescription = normalizeText(job.description ?? "");
  if (
    SWE_CORROBORATION_DESCRIPTION_PHRASES.some((phrase) =>
      normalizedDescription.includes(phrase),
    )
  ) {
    return true;
  }

  const normalizedSkills = job.skills.map((skill) => normalizeText(skill));
  return normalizedSkills.some((skill) =>
    SWE_CORROBORATION_SKILL_TERMS.some(
      (term) => skill === term || skill.includes(term),
    ),
  );
}

/** True when the title contains explicit software-engineering role indicators. */
export function hasSoftwareEngineeringTitleAlignment(title: string): boolean {
  const normalizedTitle = normalizeText(title);

  if (/\bswe\b/.test(normalizedTitle)) {
    return true;
  }

  return SWE_TITLE_PHRASES.some((phrase) => titleContainsPhrase(normalizedTitle, phrase));
}

/**
 * SWE alignment for strict gating: explicit SWE title phrases, or ambiguous titles
 * corroborated by role family plus curated skills/description evidence when allowed.
 */
export function hasSoftwareEngineeringQueryAlignment(
  title: string,
  job: JobForScoring,
  options?: {
    allowAmbiguousCorroboration?: boolean;
    acceptSpecializationAsSwe?: boolean;
  },
): boolean {
  if (hasSoftwareEngineeringTitleAlignment(title)) {
    return true;
  }

  if (detectRoleFamilyConflict(title)) {
    return false;
  }

  if (
    options?.acceptSpecializationAsSwe === true &&
    detectClearSoftwareEngineeringSpecialization(job) !== null
  ) {
    return true;
  }

  if (options?.allowAmbiguousCorroboration !== true) {
    return false;
  }

  const normalizedTitle = normalizeText(title);
  if (!hasAmbiguousSoftwareEngineeringTitle(normalizedTitle)) {
    return false;
  }

  return hasCorroboratingSoftwareEngineeringEvidence(job);
}

/** Detect a role-family conflict for explicit software-engineering query intent. */
export function detectRoleFamilyConflict(title: string): RoleFamilyConflict | null {
  const normalizedTitle = normalizeText(title);

  if (hasSoftwareEngineeringTitleAlignment(normalizedTitle)) {
    return null;
  }

  for (const { phrase, label } of ROLE_FAMILY_CONFLICT_PATTERNS) {
    if (titleContainsPhrase(normalizedTitle, phrase)) {
      return { label };
    }
  }

  if (
    titleContainsPhrase(normalizedTitle, "associate") &&
    (normalizedTitle.includes("customer success") ||
      normalizedTitle.includes("product manager"))
  ) {
    return { label: "customer success" };
  }

  return null;
}

export function roleFamilyConflictPenaltyLabel(conflict: RoleFamilyConflict): string {
  return `role family conflict: ${conflict.label}`;
}
