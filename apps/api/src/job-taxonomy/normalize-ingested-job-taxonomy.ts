import { normalizeText } from "../search/normalize.js";
import type {
  IngestedJobTaxonomy,
  IngestedJobTaxonomyInput,
  RoleFamily,
  Seniority,
} from "./taxonomy.types.js";

const SALES_TITLE_PHRASES = [
  "sales engineer",
  "solutions engineer",
  "technical solutions engineer",
  "customer engineer",
  "pre sales",
  "presales",
] as const;

const ENGINEERING_MANAGEMENT_TITLE_PHRASES = [
  "engineering manager",
  "director of engineering",
  "vp engineering",
  "vice president of engineering",
  "head of engineering",
] as const;

const PRODUCT_TITLE_PHRASES = [
  "product manager",
  "product owner",
  "customer success manager",
  "customer success",
] as const;

const DATA_TITLE_PHRASES = [
  "data scientist",
  "data analyst",
  "business analyst",
] as const;

const SOFTWARE_ENGINEERING_TITLE_PHRASES = [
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
  "data engineer",
  "security engineer",
  "devops engineer",
  "devops",
  "swe",
  "developer",
  "staff engineer",
  "principal engineer",
] as const;

/** Longer phrases first so `engineer ii` does not match `engineer i`. */
const ENTRY_TITLE_PHRASES = [
  "graduate software engineer",
  "university graduate",
  "rotational program",
  "new graduate",
  "early career",
  "early talent",
  "entry level",
  "new grad",
  "software engineer i",
  "backend engineer i",
  "platform engineer i",
  "infrastructure engineer i",
  "data engineer i",
  "site reliability engineer i",
  "swe i",
  "level 1",
  "engineer i",
] as const;

function titleIncludes(title: string, phrase: string): boolean {
  return title.includes(phrase);
}

function titleIncludesAny(title: string, phrases: readonly string[]): boolean {
  return phrases.some((phrase) => titleIncludes(title, phrase));
}

/** Avoid matching `engineer i` inside `engineer ii` / `engineer iii`. */
function titleIncludesEntryPhrase(title: string, phrase: string): boolean {
  if (phrase.endsWith(" i")) {
    const pattern = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b(?!i)`);
    return pattern.test(title);
  }

  return titleIncludes(title, phrase);
}

function isProductManagerTitle(title: string): boolean {
  return titleIncludes(title, "product manager") || titleIncludes(title, "product owner");
}

function inferRoleFamily(title: string): RoleFamily | null {
  if (titleIncludesAny(title, SALES_TITLE_PHRASES)) {
    return "sales";
  }

  if (isProductManagerTitle(title) || titleIncludesAny(title, PRODUCT_TITLE_PHRASES)) {
    return "product";
  }

  if (titleIncludesAny(title, ENGINEERING_MANAGEMENT_TITLE_PHRASES)) {
    return "engineering_management";
  }

  if (
    titleIncludes(title, "director") &&
    (titleIncludes(title, "engineering") || titleIncludes(title, "engineer"))
  ) {
    return "engineering_management";
  }

  if (
    titleIncludes(title, "engineering") &&
    titleIncludes(title, "manager") &&
    !isProductManagerTitle(title)
  ) {
    return "engineering_management";
  }

  if (titleIncludesAny(title, DATA_TITLE_PHRASES)) {
    return "data";
  }

  if (titleIncludesAny(title, SOFTWARE_ENGINEERING_TITLE_PHRASES)) {
    return "software_engineering";
  }

  if (titleIncludes(title, "engineer") || titleIncludes(title, "engineering")) {
    return "software_engineering";
  }

  return null;
}

function hasInternTitleSignal(title: string): boolean {
  return /\bintern\b/.test(title);
}

/** Title signals that should not be downgraded to entry by commitment metadata alone. */
function hasSeniorPlusTitleSignal(title: string): boolean {
  if (titleIncludes(title, "principal")) {
    return true;
  }

  if (titleIncludes(title, "staff")) {
    return true;
  }

  if (titleIncludes(title, "expert")) {
    return true;
  }

  if (titleIncludes(title, "senior") || /\bsr\b/.test(title)) {
    return true;
  }

  if (titleIncludes(title, "lead") && !titleIncludes(title, "team lead")) {
    return true;
  }

  return false;
}

function hasEntryTitleSignals(title: string, roleFamily: RoleFamily): boolean {
  if (ENTRY_TITLE_PHRASES.some((phrase) => titleIncludesEntryPhrase(title, phrase))) {
    return true;
  }

  if (!["software_engineering", "sales", "data", "product"].includes(roleFamily)) {
    return false;
  }

  if (titleIncludes(title, "junior")) {
    return true;
  }

  if (titleIncludes(title, "associate")) {
    return true;
  }

  return false;
}

function inferEngineeringManagementSeniority(title: string): Seniority {
  if (
    titleIncludes(title, "director of engineering") ||
    (titleIncludes(title, "director") &&
      (titleIncludes(title, "engineering") || titleIncludes(title, "engineer")))
  ) {
    return "director";
  }

  if (titleIncludes(title, "engineering manager")) {
    return "manager";
  }

  if (titleIncludes(title, "manager")) {
    return "manager";
  }

  return "mid";
}

function inferSeniority(
  title: string,
  roleFamily: RoleFamily,
  employmentType: string | null | undefined,
): Seniority {
  if (roleFamily === "engineering_management") {
    return inferEngineeringManagementSeniority(title);
  }

  if (titleIncludes(title, "principal")) {
    return "principal";
  }

  if (titleIncludes(title, "staff")) {
    return "staff";
  }

  if (titleIncludes(title, "expert")) {
    return "senior";
  }

  if (
    titleIncludes(title, "senior") ||
    /\bsr\b/.test(title) ||
    (titleIncludes(title, "lead") && !titleIncludes(title, "team lead"))
  ) {
    return "senior";
  }

  if (hasInternTitleSignal(title)) {
    return "entry";
  }

  if (employmentType === "internship" && !hasSeniorPlusTitleSignal(title)) {
    return "entry";
  }

  if (hasEntryTitleSignals(title, roleFamily)) {
    return "entry";
  }

  return "mid";
}

export function normalizeIngestedJobTaxonomy(
  input: IngestedJobTaxonomyInput,
): IngestedJobTaxonomy {
  const title = normalizeText(input.title);
  const roleFamily = inferRoleFamily(title);

  if (roleFamily === null) {
    return { roleFamily: null, seniority: null };
  }

  return {
    roleFamily,
    seniority: inferSeniority(title, roleFamily, input.employmentType),
  };
}
