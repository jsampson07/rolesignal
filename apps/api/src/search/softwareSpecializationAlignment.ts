import { normalizeText } from "./normalize.js";
import type { JobForScoring, SpecializationIntent } from "./search.types.js";

export type SoftwareSpecialization = "backend" | "frontend" | "fullstack";

export type SpecializationAlignmentStrictness = "relaxed" | "standard" | "strict";

export type SpecializationAlignmentTier =
  | "explicit"
  | "adjacent"
  | "generalist_fullstack"
  | "generic_swe"
  | "conflict"
  | "missing_specialization";

export type SpecializationAlignmentResult = {
  tier: SpecializationAlignmentTier;
  conflictLabel: string | null;
  evidenceSources: readonly string[];
};

const SOFTWARE_SPECIALIZATIONS = new Set<SoftwareSpecialization>([
  "backend",
  "frontend",
  "fullstack",
]);

const BACKEND_TITLE_PHRASES = [
  "backend engineer",
  "backend developer",
  "backend software engineer",
  "server side engineer",
  "server-side engineer",
  "services engineer",
  "api engineer",
] as const;

const FRONTEND_TITLE_PHRASES = [
  "frontend engineer",
  "frontend developer",
  "front end engineer",
  "front-end engineer",
  "ui engineer",
  "ux engineer",
  "client side engineer",
  "client-side engineer",
  "web engineer",
] as const;

const FULLSTACK_TITLE_PHRASES = [
  "full stack engineer",
  "fullstack engineer",
  "full-stack engineer",
  "full stack developer",
  "fullstack developer",
  "full-stack developer",
  "full stack software engineer",
  "fullstack software engineer",
  "full-stack software engineer",
] as const;

const BACKEND_SKILL_TERMS = [
  "backend",
  "back-end",
  "server-side",
  "server side",
  "api",
  "apis",
  "distributed systems",
  "postgresql",
  "postgres",
  "mysql",
  "mongodb",
  "redis",
  "kafka",
  "microservices",
  "java",
  "go",
  "golang",
  "python",
  "node.js",
  "nodejs",
  "cloud",
  "aws",
  "gcp",
  "azure",
  "storage",
  "databases",
] as const;

const FRONTEND_SKILL_TERMS = [
  "frontend",
  "front-end",
  "front end",
  "ui",
  "ux",
  "client-side",
  "client side",
  "react",
  "vue",
  "angular",
  "javascript",
  "typescript",
  "css",
  "html",
  "design systems",
  "web app",
] as const;

const FULLSTACK_SKILL_TERMS = [
  "full stack",
  "fullstack",
  "full-stack",
] as const;

const BACKEND_DESCRIPTION_PHRASES = [
  "backend services",
  "server-side",
  "server side",
  "backend apis",
  "backend api",
  "distributed systems",
  "microservices",
  "backend infrastructure",
  "data storage",
  "cloud services",
] as const;

const FRONTEND_DESCRIPTION_PHRASES = [
  "client-side",
  "client side",
  "frontend applications",
  "frontend application",
  "user interface",
  "design systems",
  "web applications",
  "web application",
  "react components",
] as const;

const FULLSTACK_DESCRIPTION_PHRASES = [
  "full stack",
  "fullstack",
  "full-stack",
  "frontend and backend",
  "front end and back end",
] as const;

const GENERALIST_FULLSTACK_DESCRIPTION_PHRASES = [
  "web application",
  "web applications",
  "product features",
  "end-to-end",
  "end to end",
  "full product",
  "across the stack",
  "client and server",
  "user-facing features and backend",
  "frontend and backend systems",
  "ship features across the stack",
  "product engineering",
] as const;

const DATA_SCIENCE_CONFLICT_PHRASES = [
  "data scientist",
  "data science",
  "machine learning engineer",
  "ml engineer",
] as const;

const NON_SOFTWARE_ENGINEERING_CONFLICT_PHRASES = [
  "electrical engineer",
  "electrical engineering",
  "avionics",
  "mechanical engineer",
  "mechanical engineering",
  "hardware engineer",
  "aerospace engineer",
] as const;

function textContainsPhrase(text: string, phrase: string): boolean {
  const index = text.indexOf(phrase);
  if (index === -1) {
    return false;
  }

  const hasWordBoundaryBefore = index === 0 || text[index - 1] === " ";
  const afterIndex = index + phrase.length;
  const hasWordBoundaryAfter = afterIndex === text.length || text[afterIndex] === " ";

  return hasWordBoundaryBefore && hasWordBoundaryAfter;
}

function textContainsAnyPhrase(text: string, phrases: readonly string[]): boolean {
  return phrases.some((phrase) => textContainsPhrase(text, phrase));
}

function normalizeSkill(skill: string): string {
  return normalizeText(skill);
}

const SHORT_SKILL_TERMS_REQUIRING_WORD_BOUNDARY = new Set([
  "ui",
  "ux",
  "go",
  "api",
  "apis",
]);

export function skillContainsTerm(normalizedSkill: string, term: string): boolean {
  if (SHORT_SKILL_TERMS_REQUIRING_WORD_BOUNDARY.has(term)) {
    const pattern = new RegExp(`(?:^|\\s)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`);
    return pattern.test(normalizedSkill);
  }

  if (term.length <= 2) {
    return normalizedSkill === term;
  }

  if (normalizedSkill === term) {
    return true;
  }

  return textContainsPhrase(normalizedSkill, term);
}

function collectSkillEvidence(
  skills: readonly string[],
  terms: readonly string[],
): string[] {
  const matches: string[] = [];

  for (const skill of skills) {
    const normalizedSkill = normalizeSkill(skill);
    for (const term of terms) {
      if (skillContainsTerm(normalizedSkill, term)) {
        matches.push(skill);
        break;
      }
    }
  }

  return matches;
}

function buildJobEvidence(job: JobForScoring): {
  title: string;
  description: string;
  skillText: string;
  normalizedSkills: string[];
} {
  const title = normalizeText(job.title);
  const description = job.description ? normalizeText(job.description) : "";
  const normalizedSkills = job.skills.map(normalizeSkill);

  return {
    title,
    description,
    skillText: normalizedSkills.join(" "),
    normalizedSkills,
  };
}

export function isSoftwareSpecializationIntent(
  specializationIntent: SpecializationIntent,
): specializationIntent is SoftwareSpecialization {
  return (
    specializationIntent !== null &&
    SOFTWARE_SPECIALIZATIONS.has(specializationIntent as SoftwareSpecialization)
  );
}

function hasTitleOrSkillsEvidence(sources: readonly string[]): boolean {
  return sources.includes("title") || sources.includes("skills");
}

/**
 * Clear software-engineering specialization from title or skills (not description alone).
 * Used for broad SWE alignment and subset-like eligibility checks.
 */
export function detectClearSoftwareEngineeringSpecialization(
  job: JobForScoring,
): SoftwareSpecialization | null {
  if (job.roleFamily !== "software_engineering") {
    return null;
  }

  const evidence = buildJobEvidence(job);
  const fullstackTitle = hasFullstackTitleEvidence(evidence.title);
  const fullstackSkills = hasFullstackSkillEvidence(job.skills);
  const backendTitle = hasBackendTitleEvidence(evidence.title);
  const backendSkills = hasBackendSkillEvidence(job.skills);
  const frontendTitle = hasFrontendTitleEvidence(evidence.title);
  const frontendSkills = hasFrontendSkillEvidence(job.skills);

  if (
    (fullstackTitle || fullstackSkills) &&
    detectSpecializationConflict("fullstack", evidence) === null
  ) {
    return "fullstack";
  }

  if (
    (backendTitle || backendSkills) &&
    detectSpecializationConflict("backend", evidence) === null
  ) {
    return "backend";
  }

  if (
    (frontendTitle || frontendSkills) &&
    detectSpecializationConflict("frontend", evidence) === null
  ) {
    return "frontend";
  }

  return null;
}

export function softwareEngineeringSpecializationSignalLabel(
  specialization: SoftwareSpecialization,
): string {
  if (specialization === "fullstack") {
    return "software engineering specialization: full-stack";
  }

  return `software engineering specialization: ${specialization}`;
}

export function hasBackendTitleEvidence(title: string): boolean {
  const normalizedTitle = normalizeText(title);
  return (
    textContainsAnyPhrase(normalizedTitle, BACKEND_TITLE_PHRASES) ||
    textContainsPhrase(normalizedTitle, "backend")
  );
}

export function hasFrontendTitleEvidence(title: string): boolean {
  const normalizedTitle = normalizeText(title);
  return (
    textContainsAnyPhrase(normalizedTitle, FRONTEND_TITLE_PHRASES) ||
    textContainsPhrase(normalizedTitle, "frontend") ||
    textContainsPhrase(normalizedTitle, "front end")
  );
}

export function hasFullstackTitleEvidence(title: string): boolean {
  const normalizedTitle = normalizeText(title);
  if (textContainsAnyPhrase(normalizedTitle, FULLSTACK_TITLE_PHRASES)) {
    return true;
  }

  const hasFullstackMarker =
    textContainsPhrase(normalizedTitle, "fullstack") ||
    textContainsPhrase(normalizedTitle, "full stack");
  const hasSoftwareEngineerTitle =
    textContainsPhrase(normalizedTitle, "software engineer") ||
    textContainsPhrase(normalizedTitle, "software engineering");

  return hasFullstackMarker && hasSoftwareEngineerTitle;
}

function hasBackendSkillEvidence(skills: readonly string[]): boolean {
  return collectSkillEvidence(skills, BACKEND_SKILL_TERMS).length > 0;
}

function hasFrontendSkillEvidence(skills: readonly string[]): boolean {
  return collectSkillEvidence(skills, FRONTEND_SKILL_TERMS).length > 0;
}

function hasFullstackSkillEvidence(skills: readonly string[]): boolean {
  return collectSkillEvidence(skills, FULLSTACK_SKILL_TERMS).length > 0;
}

function hasBackendDescriptionEvidence(description: string): boolean {
  return textContainsAnyPhrase(description, BACKEND_DESCRIPTION_PHRASES);
}

function hasFrontendDescriptionEvidence(description: string): boolean {
  return textContainsAnyPhrase(description, FRONTEND_DESCRIPTION_PHRASES);
}

function hasFullstackDescriptionEvidence(description: string): boolean {
  return textContainsAnyPhrase(description, FULLSTACK_DESCRIPTION_PHRASES);
}

function hasGeneralistFullstackDescriptionEvidence(description: string): boolean {
  return textContainsAnyPhrase(description, GENERALIST_FULLSTACK_DESCRIPTION_PHRASES);
}

function hasMixedStackSkillEvidence(job: JobForScoring): boolean {
  return hasBackendSkillEvidence(job.skills) && hasFrontendSkillEvidence(job.skills);
}

function hasMixedStackDescriptionEvidence(description: string): boolean {
  return hasBackendDescriptionEvidence(description) && hasFrontendDescriptionEvidence(description);
}

/**
 * Generic SWE title with broad product/full-stack engineering evidence.
 * Full-stack queries only; does not apply to backend/frontend specialization.
 */
export type ClassifySpecializationAlignmentOptions = {
  /** When true, mixed frontend+backend skills can qualify generic SWE for full-stack. */
  allowGeneralistSkillEvidence?: boolean;
};

export function hasGeneralistFullstackEvidence(
  job: JobForScoring,
  evidence: ReturnType<typeof buildJobEvidence>,
  options: { allowSkillEvidence: boolean } = { allowSkillEvidence: false },
): boolean {
  if (job.roleFamily !== "software_engineering" && job.roleFamily !== null) {
    return false;
  }

  if (!hasGeneralistFullstackEligibleTitle(evidence.title)) {
    return false;
  }

  if (
    hasFullstackTitleEvidence(evidence.title) ||
    hasBackendTitleEvidence(evidence.title) ||
    hasFrontendTitleEvidence(evidence.title)
  ) {
    return false;
  }

  if (textContainsAnyPhrase(evidence.title, NICHE_SWE_WITHOUT_SPEC_PHRASES)) {
    return false;
  }

  const hasBroadEvidence =
    hasMixedStackDescriptionEvidence(evidence.description) ||
    hasGeneralistFullstackDescriptionEvidence(evidence.description) ||
    (options.allowSkillEvidence && hasMixedStackSkillEvidence(job));

  return hasBroadEvidence;
}

export function isSingleSidedFullstackAdjacentEvidence(
  evidenceSources: readonly string[],
): boolean {
  return evidenceSources.length === 1 && evidenceSources[0] === "adjacent specialization evidence";
}

const NICHE_SWE_WITHOUT_SPEC_PHRASES = [
  "flight software",
  "embedded software",
  "firmware engineer",
  "avionics",
  "hardware software",
] as const;

function hasGeneralistFullstackEligibleTitle(title: string): boolean {
  return (
    textContainsPhrase(title, "software engineer") ||
    textContainsPhrase(title, "software engineering") ||
    /\bswe\b/.test(title)
  );
}

function hasGenericSoftwareEngineeringTitle(title: string): boolean {
  return (
    hasGeneralistFullstackEligibleTitle(title) ||
    textContainsPhrase(title, "developer")
  );
}

function isGenericSweWithoutRequestedTitleSpecialization(
  title: string,
  requested: SoftwareSpecialization,
): boolean {
  if (!hasGenericSoftwareEngineeringTitle(title)) {
    return false;
  }

  if (requested === "backend" && hasBackendTitleEvidence(title)) {
    return false;
  }

  if (requested === "frontend" && hasFrontendTitleEvidence(title)) {
    return false;
  }

  if (requested === "fullstack" && hasFullstackTitleEvidence(title)) {
    return false;
  }

  return true;
}

function shouldTreatGenericSweSkillOrDescriptionEvidenceAsFallback(
  title: string,
  requested: SoftwareSpecialization,
  strictness: SpecializationAlignmentStrictness,
  evidenceSources: readonly string[],
  hasSpecializationEvidence: boolean,
): boolean {
  if (strictness === "relaxed" || !hasSpecializationEvidence) {
    return false;
  }

  if (!isGenericSweWithoutRequestedTitleSpecialization(title, requested)) {
    return false;
  }

  return !evidenceSources.includes("title");
}

function isNicheSoftwareTitleWithoutRequestedSpecialization(
  title: string,
  requested: SoftwareSpecialization,
): boolean {
  if (textContainsAnyPhrase(title, NICHE_SWE_WITHOUT_SPEC_PHRASES)) {
    return true;
  }

  if (requested === "backend" && hasFrontendTitleEvidence(title) && !hasBackendTitleEvidence(title)) {
    return true;
  }

  if (
    requested === "frontend" &&
    hasBackendTitleEvidence(title) &&
    !hasFrontendTitleEvidence(title) &&
    !hasFullstackTitleEvidence(title)
  ) {
    return true;
  }

  return false;
}

function detectCrossSpecializationConflict(
  requested: SoftwareSpecialization,
  evidence: ReturnType<typeof buildJobEvidence>,
): string | null {
  if (requested === "backend" && hasFrontendTitleEvidence(evidence.title) && !hasBackendTitleEvidence(evidence.title)) {
    return "frontend specialization";
  }

  if (
    requested === "frontend" &&
    hasBackendTitleEvidence(evidence.title) &&
    !hasFrontendTitleEvidence(evidence.title) &&
    !hasFullstackTitleEvidence(evidence.title)
  ) {
    return "backend specialization";
  }

  if (
    requested === "fullstack" &&
    ((hasFrontendTitleEvidence(evidence.title) && !hasFullstackTitleEvidence(evidence.title) && !hasBackendTitleEvidence(evidence.title)) ||
      (hasBackendTitleEvidence(evidence.title) &&
        !hasFullstackTitleEvidence(evidence.title) &&
        !hasFrontendTitleEvidence(evidence.title)))
  ) {
    return null;
  }

  return null;
}

function detectSpecializationConflict(
  requested: SoftwareSpecialization,
  evidence: ReturnType<typeof buildJobEvidence>,
): string | null {
  if (textContainsAnyPhrase(evidence.title, DATA_SCIENCE_CONFLICT_PHRASES)) {
    return "data science";
  }

  if (textContainsAnyPhrase(evidence.title, NON_SOFTWARE_ENGINEERING_CONFLICT_PHRASES)) {
    return "non-software engineering discipline";
  }

  if (evidence.title.includes("data scientist") || evidence.title.includes("data analyst")) {
    return "data science";
  }

  const crossSpecializationConflict = detectCrossSpecializationConflict(requested, evidence);
  if (crossSpecializationConflict) {
    return crossSpecializationConflict;
  }

  if (requested === "backend" && hasFrontendTitleEvidence(evidence.title) && !hasBackendTitleEvidence(evidence.title)) {
    return "frontend specialization";
  }

  if (
    requested === "frontend" &&
    hasBackendTitleEvidence(evidence.title) &&
    !hasFrontendTitleEvidence(evidence.title) &&
    !hasFullstackTitleEvidence(evidence.title)
  ) {
    return "backend specialization";
  }

  return null;
}

function collectEvidenceSources(
  hasTitle: boolean,
  hasSkills: boolean,
  hasDescription: boolean,
): string[] {
  if (hasTitle) {
    return ["title"];
  }
  if (hasSkills) {
    return ["skills"];
  }
  if (hasDescription) {
    return ["description"];
  }
  return [];
}

function evaluateSpecializationEvidence(
  specialization: SoftwareSpecialization,
  job: JobForScoring,
): {
  hasExplicit: boolean;
  hasAdjacent: boolean;
  evidenceSources: string[];
} {
  const evidence = buildJobEvidence(job);

  const backendTitle = hasBackendTitleEvidence(evidence.title);
  const backendSkills = hasBackendSkillEvidence(job.skills);
  const backendDescription = hasBackendDescriptionEvidence(evidence.description);
  const hasBackend = backendTitle || backendSkills || backendDescription;

  const frontendTitle = hasFrontendTitleEvidence(evidence.title);
  const frontendSkills = hasFrontendSkillEvidence(job.skills);
  const frontendDescription = hasFrontendDescriptionEvidence(evidence.description);
  const hasFrontend = frontendTitle || frontendSkills || frontendDescription;

  const fullstackTitle = hasFullstackTitleEvidence(evidence.title);
  const fullstackSkills = hasFullstackSkillEvidence(job.skills);
  const fullstackDescription = hasFullstackDescriptionEvidence(evidence.description);
  const hasFullstack = fullstackTitle || fullstackSkills || fullstackDescription;

  if (specialization === "backend") {
    if (hasBackend) {
      return {
        hasExplicit: true,
        hasAdjacent: false,
        evidenceSources: collectEvidenceSources(backendTitle, backendSkills, backendDescription),
      };
    }

    if (hasFullstack) {
      return {
        hasExplicit: false,
        hasAdjacent: true,
        evidenceSources: ["adjacent full-stack evidence"],
      };
    }

    return { hasExplicit: false, hasAdjacent: false, evidenceSources: [] };
  }

  if (specialization === "frontend") {
    if (hasFrontend) {
      return {
        hasExplicit: true,
        hasAdjacent: false,
        evidenceSources: collectEvidenceSources(frontendTitle, frontendSkills, frontendDescription),
      };
    }

    if (hasFullstack) {
      return {
        hasExplicit: false,
        hasAdjacent: true,
        evidenceSources: ["adjacent full-stack evidence"],
      };
    }

    return { hasExplicit: false, hasAdjacent: false, evidenceSources: [] };
  }

  if (specialization === "fullstack") {
    if (hasFullstack) {
      return {
        hasExplicit: true,
        hasAdjacent: false,
        evidenceSources: collectEvidenceSources(
          fullstackTitle,
          fullstackSkills,
          fullstackDescription,
        ),
      };
    }

    if (hasBackend && hasFrontend) {
      return {
        hasExplicit: false,
        hasAdjacent: true,
        evidenceSources: ["adjacent backend and frontend evidence"],
      };
    }

    if (hasBackend || hasFrontend) {
      return {
        hasExplicit: false,
        hasAdjacent: true,
        evidenceSources: ["adjacent specialization evidence"],
      };
    }

    return { hasExplicit: false, hasAdjacent: false, evidenceSources: [] };
  }

  return { hasExplicit: false, hasAdjacent: false, evidenceSources: [] };
}

export function classifySpecializationAlignment(
  specialization: SoftwareSpecialization,
  job: JobForScoring,
  strictness: SpecializationAlignmentStrictness,
  options: ClassifySpecializationAlignmentOptions = {},
): SpecializationAlignmentResult {
  const evidence = buildJobEvidence(job);
  const conflictLabel = detectSpecializationConflict(specialization, evidence);
  const allowGeneralistSkillEvidence = options.allowGeneralistSkillEvidence ?? false;

  if (conflictLabel) {
    return {
      tier: "conflict",
      conflictLabel,
      evidenceSources: [],
    };
  }

  const evaluated = evaluateSpecializationEvidence(specialization, job);
  const generalistFullstackEligible =
    specialization === "fullstack" &&
    hasGeneralistFullstackEvidence(job, evidence, {
      allowSkillEvidence: allowGeneralistSkillEvidence,
    });

  if (
    shouldTreatGenericSweSkillOrDescriptionEvidenceAsFallback(
      evidence.title,
      specialization,
      strictness,
      evaluated.evidenceSources,
      evaluated.hasExplicit || evaluated.hasAdjacent,
    ) &&
    !generalistFullstackEligible
  ) {
    return {
      tier: "generic_swe",
      conflictLabel: null,
      evidenceSources: [],
    };
  }

  if (evaluated.hasExplicit) {
    if (
      (strictness === "strict" || strictness === "standard") &&
      !hasTitleOrSkillsEvidence(evaluated.evidenceSources)
    ) {
      return {
        tier: "adjacent",
        conflictLabel: null,
        evidenceSources: evaluated.evidenceSources,
      };
    }

    return {
      tier: "explicit",
      conflictLabel: null,
      evidenceSources: evaluated.evidenceSources,
    };
  }

  if (
    generalistFullstackEligible
  ) {
    return {
      tier: "generalist_fullstack",
      conflictLabel: null,
      evidenceSources: ["generalist software engineering evidence"],
    };
  }

  if (evaluated.hasAdjacent) {
    return {
      tier: "adjacent",
      conflictLabel: null,
      evidenceSources: evaluated.evidenceSources,
    };
  }

  if (hasGenericSoftwareEngineeringTitle(evidence.title)) {
    if (
      (strictness === "strict" || strictness === "standard") &&
      isNicheSoftwareTitleWithoutRequestedSpecialization(evidence.title, specialization)
    ) {
      return {
        tier: "missing_specialization",
        conflictLabel: null,
        evidenceSources: [],
      };
    }

    return {
      tier: "generic_swe",
      conflictLabel: null,
      evidenceSources: [],
    };
  }

  if (strictness === "relaxed") {
    return {
      tier: "generic_swe",
      conflictLabel: null,
      evidenceSources: [],
    };
  }

  return {
    tier: "missing_specialization",
    conflictLabel: null,
    evidenceSources: [],
  };
}

export function specializationAlignmentSignalLabel(
  specialization: SoftwareSpecialization,
): string {
  if (specialization === "fullstack") {
    return "full-stack specialization alignment";
  }

  return `${specialization} specialization alignment`;
}

export function adjacentSpecializationSignalLabel(
  specialization: SoftwareSpecialization,
): string {
  if (specialization === "fullstack") {
    return "adjacent full-stack specialization alignment";
  }

  return `adjacent ${specialization} specialization alignment`;
}

export function specializationConflictPenaltyLabel(conflictLabel: string): string {
  return `role specialization conflict: ${conflictLabel}`;
}

export function missingSpecializationPenaltyLabel(
  specialization: SoftwareSpecialization,
): string {
  if (specialization === "fullstack") {
    return "missing full-stack specialization alignment";
  }

  return `missing ${specialization} specialization alignment`;
}

export function genericSpecializationPenaltyLabel(
  specialization: SoftwareSpecialization,
): string {
  return `generic software role without ${specialization} specialization evidence`;
}

export function genericSpecializationBelowThresholdPenaltyLabel(
  specialization: SoftwareSpecialization,
): string {
  if (specialization === "fullstack") {
    return "generic software engineering fallback below full-stack specialization threshold";
  }

  return `generic software engineering fallback below ${specialization} specialization threshold`;
}

export function generalistFullstackAlignmentSignalLabel(): string {
  return "generalist full-stack specialization alignment";
}

export function singleSidedFullstackPenaltyLabel(): string {
  return "single-sided specialization below full-stack intent";
}

export function detectSoftwareEngineeringSpecializationForBroadQuery(
  job: JobForScoring,
): { specialization: SoftwareSpecialization; signalLabel: string } | null {
  const specialization = detectClearSoftwareEngineeringSpecialization(job);
  if (!specialization) {
    return null;
  }

  return {
    specialization,
    signalLabel: softwareEngineeringSpecializationSignalLabel(specialization),
  };
}
