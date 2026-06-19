import { stripSkillTokensFromNormalizedQuery } from "../job-taxonomy/extract-job-skills.js";
import { normalizeText } from "./normalize.js";
import { parseQuerySkills } from "./parseQuerySkills.js";
import type {
  QueryIntent,
  QueryIntentV2,
  QueryShape,
  RoleFamilyIntent,
  SeniorityTarget,
  SpecializationAlignmentStrictness,
  SpecializationIntent,
} from "./search.types.js";
import { isSoftwareSpecializationIntent } from "./softwareSpecializationAlignment.js";
import { SENIORITY_TARGETS } from "./search.types.js";

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "at",
  "for",
  "in",
  "level",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

const ENTRY_LEVEL_QUERY_TERMS = [
  "entry",
  "entry level",
  "junior",
  "associate",
  "new grad",
  "new graduate",
  "early career",
  "early talent",
  "university",
  "graduate",
  "campus",
  "engineer i",
  "level i",
];

const NEW_GRAD_QUERY_TERMS = [
  "new grad",
  "new graduate",
  "university",
  "campus",
  "graduate",
];

const SENIOR_IC_QUERY_TERMS = ["senior", "staff", "principal"];

const MANAGEMENT_QUERY_TERMS = [
  "manager",
  "director",
  "management",
  "engineering manager",
  "engineering management",
];

const SENIOR_PLUS_QUERY_TERMS = [
  ...SENIOR_IC_QUERY_TERMS,
  ...MANAGEMENT_QUERY_TERMS,
];

const SALES_QUERY_TERMS = ["sales engineer", "solutions engineer", "pre sales", "presales"];

const STRONG_SOFTWARE_QUERY_TERMS = [
  "software",
  "swe",
  "developer",
  "backend",
  "frontend",
  "fullstack",
  "full stack",
  "full-stack",
];

const GENERIC_ENGINEERING_QUERY_TERMS = ["engineer", "engineering"];

const COMPOUND_ROLE_PHRASES = [
  "software engineer",
  "sales engineer",
  "solutions engineer",
  "data analyst",
  "data engineer",
  "data scientist",
  "data science",
  "backend engineer",
  "frontend engineer",
  "full stack engineer",
  "fullstack engineer",
  "full-stack engineer",
  "platform engineer",
  "site reliability engineer",
  "engineering manager",
  "full stack software engineer",
  "fullstack software engineer",
  "frontend software engineer",
  "backend software engineer",
  "new grad",
  "new graduate",
  "early career",
  "fullstack",
  "full-stack",
  "full stack",
];

const DATA_CATEGORY_TOKENS = new Set(["data"]);
const SALES_CATEGORY_TOKENS = new Set(["sales"]);

const SENIORITY_TARGET_PHRASES: Record<SeniorityTarget, readonly string[]> = {
  entry: ["entry"],
  junior: ["junior"],
  associate: ["associate"],
  senior: ["senior"],
  staff: ["staff"],
  principal: ["principal"],
  manager: ["manager", "management"],
  director: ["director"],
};

const SPECIALIZATION_PHRASES: readonly {
  specialization: SpecializationIntent;
  phrases: readonly string[];
}[] = [
  { specialization: "fullstack", phrases: ["full stack software engineer", "fullstack software engineer", "full stack engineer", "fullstack engineer", "full-stack engineer", "full stack", "fullstack", "full-stack"] },
  { specialization: "platform", phrases: ["site reliability engineer", "platform engineer"] },
  { specialization: "data", phrases: ["data engineer", "data analyst"] },
  { specialization: "backend", phrases: ["backend software engineer", "backend engineer", "backend"] },
  { specialization: "frontend", phrases: ["frontend software engineer", "frontend engineer", "frontend"] },
  { specialization: "security", phrases: ["security"] },
  { specialization: "ai", phrases: ["ai"] },
];

type BaseQueryIntent = Omit<
  QueryIntent,
  "isBroadCategoryQuery" | "isTitleOrSeniorityOnlyQuery" | "explicitSeniorityTargets"
>;

function containsAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

function queryContains(normalizedQuery: string, term: string): boolean {
  return normalizedQuery.includes(term);
}

export function getMeaningfulQueryTokens(normalizedQuery: string): string[] {
  return normalizedQuery
    .split(" ")
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function isCompoundRoleQuery(normalizedQuery: string): boolean {
  return COMPOUND_ROLE_PHRASES.some((phrase) => normalizedQuery.includes(phrase));
}

function findLongestCompoundRolePhrase(normalizedQuery: string): string | null {
  const matches = COMPOUND_ROLE_PHRASES.filter((phrase) =>
    normalizedQuery.includes(phrase),
  );

  if (matches.length === 0) {
    return null;
  }

  return matches.sort((left, right) => right.length - left.length)[0]!;
}

const TITLE_CLOSENESS_PREFIX_TERMS = [
  ...ENTRY_LEVEL_QUERY_TERMS,
  ...SENIOR_IC_QUERY_TERMS,
  ...MANAGEMENT_QUERY_TERMS,
].sort((left, right) => right.length - left.length);

function stripRequestedSkillsFromQuery(
  normalizedQuery: string,
  requestedSkills: readonly string[],
): string {
  return stripSkillTokensFromNormalizedQuery(normalizedQuery, requestedSkills);
}

function extractTitleClosenessPrefix(
  normalizedQuery: string,
  roleIndex: number,
): string {
  const beforeRole = normalizeText(normalizedQuery.slice(0, roleIndex));
  if (!beforeRole) {
    return "";
  }

  for (const term of TITLE_CLOSENESS_PREFIX_TERMS) {
    if (beforeRole === term) {
      return beforeRole;
    }
  }

  return "";
}

function extractTitleClosenessSuffix(afterRole: string): string {
  if (!afterRole) {
    return "";
  }

  for (const term of TITLE_CLOSENESS_PREFIX_TERMS) {
    if (afterRole === term) {
      return afterRole;
    }
  }

  return "";
}

function hasExplicitSoftwareEngineerTitleIntent(normalizedQuery: string): boolean {
  if (queryContains(normalizedQuery, "software engineer")) {
    return true;
  }

  return /\bswe\b/.test(normalizedQuery);
}

function buildTitlePhraseQuery(
  normalizedQuery: string,
  requestedSkills: readonly string[],
): string {
  const rolePhrase = findLongestCompoundRolePhrase(normalizedQuery);
  if (!rolePhrase) {
    const skillStripped = stripRequestedSkillsFromQuery(normalizedQuery, requestedSkills);
    return skillStripped.length > 0 ? skillStripped : normalizedQuery;
  }

  const roleIndex = normalizedQuery.indexOf(rolePhrase);
  const prefix = extractTitleClosenessPrefix(normalizedQuery, roleIndex);
  const suffix = extractTitleClosenessSuffix(
    normalizeText(normalizedQuery.slice(roleIndex + rolePhrase.length)),
  );

  if (prefix && suffix) {
    return normalizeText(`${prefix} ${rolePhrase} ${suffix}`);
  }

  if (prefix) {
    return normalizeText(`${prefix} ${rolePhrase}`);
  }

  if (suffix) {
    return normalizeText(`${suffix} ${rolePhrase}`);
  }

  return rolePhrase;
}

function buildFullTitleQuery(
  normalizedQuery: string,
  requestedSkills: readonly string[],
): string {
  const skillStripped = stripRequestedSkillsFromQuery(normalizedQuery, requestedSkills);
  return skillStripped.length > 0 ? skillStripped : normalizedQuery;
}

function isStandaloneFullstackSpecializationQuery(normalizedQuery: string): boolean {
  return (
    normalizedQuery === "fullstack" ||
    normalizedQuery === "full-stack" ||
    normalizedQuery === "full stack"
  );
}

function isBroadCategoryQuery(
  normalizedQuery: string,
  intent: BaseQueryIntent,
): boolean {
  if (
    intent.explicitlyWantsSales ||
    intent.wantsEntryLevel ||
    intent.explicitlyWantsSeniorPlus ||
    intent.wantsManagement
  ) {
    return false;
  }

  if (isCompoundRoleQuery(normalizedQuery)) {
    return false;
  }

  if (isStandaloneFullstackSpecializationQuery(normalizedQuery)) {
    return false;
  }

  const meaningfulTokens = getMeaningfulQueryTokens(normalizedQuery);
  return meaningfulTokens.length >= 1 && meaningfulTokens.length <= 2;
}

function extractExplicitSeniorityTargets(
  normalizedQuery: string,
): SeniorityTarget[] {
  const targets: SeniorityTarget[] = [];

  for (const target of SENIORITY_TARGETS) {
    const phrases = SENIORITY_TARGET_PHRASES[target];
    if (phrases.some((phrase) => normalizedQuery.includes(phrase))) {
      targets.push(target);
    }
  }

  return targets;
}

function isTitleOrSeniorityOnlyQuery(
  normalizedQuery: string,
  intent: BaseQueryIntent,
): boolean {
  if (intent.wantsSoftwareEngineering || intent.explicitlyWantsSales) {
    return false;
  }

  if (isCompoundRoleQuery(normalizedQuery)) {
    return false;
  }

  if (isSoftwareSpecializationIntent(deriveSpecializationIntent(normalizedQuery))) {
    return false;
  }

  return intent.wantsEntryLevel || intent.wantsManagement || intent.wantsSeniorIc;
}

function deriveQueryShape(intent: QueryIntent): QueryShape {
  if (intent.isBroadCategoryQuery) {
    return "broad_category";
  }

  if (intent.isTitleOrSeniorityOnlyQuery) {
    return "title_seniority_only";
  }

  return "compound";
}

function deriveRoleFamilyIntent(
  normalizedQuery: string,
  intent: QueryIntent,
): RoleFamilyIntent {
  if (intent.explicitlyWantsSales) {
    return "sales";
  }

  if (intent.wantsManagement) {
    return "engineering_management";
  }

  const meaningfulTokens = getMeaningfulQueryTokens(normalizedQuery);
  if (meaningfulTokens.some((token) => DATA_CATEGORY_TOKENS.has(token))) {
    return "data";
  }

  if (intent.wantsSoftwareEngineering) {
    return "software_engineering";
  }

  if (meaningfulTokens.some((token) => SALES_CATEGORY_TOKENS.has(token))) {
    return "sales";
  }

  return null;
}

function deriveSpecializationIntent(normalizedQuery: string): SpecializationIntent {
  const matches: { specialization: SpecializationIntent; phraseLength: number }[] = [];

  for (const { specialization, phrases } of SPECIALIZATION_PHRASES) {
    for (const phrase of phrases) {
      if (normalizedQuery.includes(phrase)) {
        matches.push({ specialization, phraseLength: phrase.length });
      }
    }
  }

  if (matches.length === 0) {
    return null;
  }

  matches.sort((left, right) => right.phraseLength - left.phraseLength);
  return matches[0]!.specialization;
}

function requiresStrictSoftwareEngineeringAlignment(
  intent: QueryIntent,
  roleFamilyIntent: RoleFamilyIntent,
  primaryRolePhrase: string | null,
  queryShape: QueryShape,
  specializationIntent: SpecializationIntent,
): boolean {
  if (intent.explicitlyWantsSales || intent.isTitleOrSeniorityOnlyQuery) {
    return false;
  }

  if (intent.isBroadCategoryQuery && !intent.wantsExplicitSoftwareEngineerTitle) {
    return false;
  }

  if (intent.wantsExplicitSoftwareEngineerTitle) {
    return true;
  }

  if (
    queryShape === "compound" &&
    roleFamilyIntent === "software_engineering" &&
    isSoftwareSpecializationIntent(specializationIntent)
  ) {
    return true;
  }

  return (
    queryShape === "compound" &&
    primaryRolePhrase !== null &&
    roleFamilyIntent === "software_engineering"
  );
}

function deriveSpecializationAlignmentStrictness(
  queryShape: QueryShape,
  primaryRolePhrase: string | null,
  specializationIntent: SpecializationIntent,
  wantsEntryLevel: boolean,
): SpecializationAlignmentStrictness | null {
  if (!isSoftwareSpecializationIntent(specializationIntent)) {
    return null;
  }

  if (queryShape === "broad_category") {
    return "relaxed";
  }

  if (primaryRolePhrase !== null && primaryRolePhrase.includes("engineer")) {
    return "strict";
  }

  if (wantsEntryLevel) {
    return "strict";
  }

  return "standard";
}

function deriveDisallowedSenioritySignals(intent: QueryIntent): SeniorityTarget[] {
  const disallowed = new Set<SeniorityTarget>();

  if (intent.wantsEntryLevel && !intent.explicitlyWantsSeniorPlus) {
    for (const target of ["senior", "staff", "principal", "manager", "director"] as const) {
      disallowed.add(target);
    }
  }

  if (intent.wantsSeniorIc && !intent.wantsManagement && !intent.wantsEntryLevel) {
    disallowed.add("entry");
    disallowed.add("manager");
    disallowed.add("director");
  }

  if (intent.explicitSeniorityTargets.includes("director")) {
    for (const target of ["entry", "senior", "staff", "principal", "manager"] as const) {
      disallowed.add(target);
    }
  }

  return [...disallowed];
}

export function parseQueryIntent(normalizedQuery: string): QueryIntentV2 {
  const requestedSkills = parseQuerySkills(normalizedQuery);
  const explicitlyWantsSales = containsAny(normalizedQuery, SALES_QUERY_TERMS);
  const wantsSeniorIc = containsAny(normalizedQuery, SENIOR_IC_QUERY_TERMS);
  const wantsManagement = containsAny(normalizedQuery, MANAGEMENT_QUERY_TERMS);
  const explicitlyWantsSeniorPlus = containsAny(
    normalizedQuery,
    SENIOR_PLUS_QUERY_TERMS,
  );

  const wantsBroadEngineering =
    !explicitlyWantsSales &&
    containsAny(normalizedQuery, GENERIC_ENGINEERING_QUERY_TERMS);

  const wantsExplicitSoftwareEngineerTitle =
    !explicitlyWantsSales && hasExplicitSoftwareEngineerTitleIntent(normalizedQuery);

  const wantsSoftwareEngineering =
    !explicitlyWantsSales &&
    (containsAny(normalizedQuery, STRONG_SOFTWARE_QUERY_TERMS) || wantsBroadEngineering);

  const wantsEntryLevel =
    containsAny(normalizedQuery, ENTRY_LEVEL_QUERY_TERMS) &&
    !explicitlyWantsSeniorPlus;

  const wantsExplicitNewGrad =
    wantsEntryLevel && containsAny(normalizedQuery, NEW_GRAD_QUERY_TERMS);

  const baseIntent: BaseQueryIntent = {
    wantsBroadEngineering,
    wantsExplicitSoftwareEngineerTitle,
    wantsSoftwareEngineering,
    wantsEntryLevel,
    wantsExplicitNewGrad,
    explicitlyWantsSeniorPlus,
    explicitlyWantsSales,
    wantsSeniorIc,
    wantsManagement,
    requestedSkills,
  };

  const explicitSeniorityTargets = extractExplicitSeniorityTargets(normalizedQuery);
  const isBroadCategory = isBroadCategoryQuery(normalizedQuery, baseIntent);
  const isTitleOrSeniorityOnly = isTitleOrSeniorityOnlyQuery(normalizedQuery, baseIntent);

  const coreIntent: QueryIntent = {
    ...baseIntent,
    explicitSeniorityTargets,
    isBroadCategoryQuery: isBroadCategory,
    isTitleOrSeniorityOnlyQuery: isTitleOrSeniorityOnly,
  };

  const queryWithoutSkills = stripRequestedSkillsFromQuery(
    normalizedQuery,
    requestedSkills,
  );
  const primaryRolePhrase = findLongestCompoundRolePhrase(normalizedQuery);
  const titlePhraseQuery = buildTitlePhraseQuery(normalizedQuery, requestedSkills);
  const fullTitleQuery = buildFullTitleQuery(normalizedQuery, requestedSkills);

  const queryShape = deriveQueryShape(coreIntent);
  const roleFamilyIntent = deriveRoleFamilyIntent(normalizedQuery, coreIntent);
  const specializationIntent = deriveSpecializationIntent(normalizedQuery);
  const specializationAlignmentStrictness = deriveSpecializationAlignmentStrictness(
    queryShape,
    primaryRolePhrase,
    specializationIntent,
    coreIntent.wantsEntryLevel,
  );

  return {
    ...coreIntent,
    normalizedQuery,
    queryWithoutSkills,
    primaryRolePhrase,
    titlePhraseQuery,
    fullTitleQuery,
    hasTitleSpecialization: fullTitleQuery !== titlePhraseQuery,
    meaningfulTokens: getMeaningfulQueryTokens(normalizedQuery),
    queryShape,
    roleFamilyIntent,
    specializationIntent,
    requiresSpecializationAlignment: isSoftwareSpecializationIntent(specializationIntent),
    specializationAlignmentStrictness,
    requiresStrictSoftwareEngineeringAlignment: requiresStrictSoftwareEngineeringAlignment(
      coreIntent,
      roleFamilyIntent,
      primaryRolePhrase,
      queryShape,
      specializationIntent,
    ),
    disallowedSenioritySignals: deriveDisallowedSenioritySignals(coreIntent),
  };
}
