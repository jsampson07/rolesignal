import type { Prisma } from "@prisma/client";

import { JOB_STATUS_OPEN } from "../types/job-status.js";
import { buildQuerySearchText } from "./normalize.js";
import { parseQueryIntent } from "./parseQueryIntent.js";
import type {
  BuildSearchCandidateFilterInput,
  JobCandidateMatchFields,
  SearchCandidateFilterResult,
} from "./searchCandidate.types.js";
import type { QueryIntentV2, RoleFamilyIntent } from "./search.types.js";
import {
  hasBackendTitleEvidence,
  hasFrontendTitleEvidence,
  hasFullstackTitleEvidence,
} from "./softwareSpecializationAlignment.js";

const ENTRY_TITLE_PATTERNS = [
  "entry level",
  "new grad",
  "new graduate",
  "early career",
  "early talent",
  "university graduate",
  "graduate software engineer",
  "engineer i",
  "level i",
  "campus",
  "associate software engineer",
  "junior",
  "intern",
] as const;

const ENGINEERING_TITLE_PATTERNS = ["engineer", "engineering", "developer", "swe"] as const;

const DATA_TITLE_PATTERNS = [
  "data scientist",
  "data engineer",
  "data analyst",
  "data science",
  "machine learning",
  "ml engineer",
] as const;

const SALES_TITLE_PATTERNS = [
  "sales engineer",
  "solutions engineer",
  "pre sales",
  "presales",
] as const;

const MANAGEMENT_TITLE_PATTERNS = [
  "engineering manager",
  "director of engineering",
  "head of engineering",
] as const;

function titleContainsInsensitive(title: string, phrase: string): boolean {
  return title.toLowerCase().includes(phrase.toLowerCase());
}

function textFieldContains(field: string | null, phrase: string): boolean {
  if (!field) {
    return false;
  }

  return field.toLowerCase().includes(phrase.toLowerCase());
}

function prismaTitleContains(phrase: string): Prisma.JobWhereInput {
  return { title: { contains: phrase, mode: "insensitive" } };
}

function prismaDescriptionContains(phrase: string): Prisma.JobWhereInput {
  return { description: { contains: phrase, mode: "insensitive" } };
}

function buildCompanyConstraint(companySlugs: string[] | undefined): Prisma.JobWhereInput | null {
  if (!companySlugs || companySlugs.length === 0) {
    return null;
  }

  return { company: { slug: { in: companySlugs } } };
}

function buildBaseConstraints(
  companySlugs: string[] | undefined,
  excludeJobIds?: string[],
): Prisma.JobWhereInput[] {
  const constraints: Prisma.JobWhereInput[] = [{ status: JOB_STATUS_OPEN }];
  const companyConstraint = buildCompanyConstraint(companySlugs);
  if (companyConstraint) {
    constraints.push(companyConstraint);
  }

  if (excludeJobIds && excludeJobIds.length > 0) {
    constraints.push({ id: { notIn: excludeJobIds } });
  }

  return constraints;
}

function roleFamilyEquals(roleFamily: string): Prisma.JobWhereInput {
  return { roleFamily };
}

function seniorityIn(values: readonly string[]): Prisma.JobWhereInput {
  return { seniority: { in: [...values] } };
}

function skillsHasSome(skills: readonly string[]): Prisma.JobWhereInput | null {
  if (skills.length === 0) {
    return null;
  }

  return { skills: { hasSome: [...skills] } };
}

function buildRoleFamilyConditions(roleFamilyIntent: RoleFamilyIntent): Prisma.JobWhereInput[] {
  if (roleFamilyIntent === null) {
    return [];
  }

  const conditions: Prisma.JobWhereInput[] = [roleFamilyEquals(roleFamilyIntent)];

  switch (roleFamilyIntent) {
    case "software_engineering":
      for (const pattern of ENGINEERING_TITLE_PATTERNS) {
        conditions.push(prismaTitleContains(pattern));
      }
      break;
    case "data":
      for (const pattern of DATA_TITLE_PATTERNS) {
        conditions.push(prismaTitleContains(pattern));
      }
      break;
    case "sales":
      for (const pattern of SALES_TITLE_PATTERNS) {
        conditions.push(prismaTitleContains(pattern));
      }
      break;
    case "engineering_management":
      for (const pattern of MANAGEMENT_TITLE_PATTERNS) {
        conditions.push(prismaTitleContains(pattern));
      }
      conditions.push(prismaTitleContains("manager"));
      break;
    default:
      break;
  }

  return conditions;
}

function buildSeniorityConditions(intent: QueryIntentV2): Prisma.JobWhereInput[] {
  const conditions: Prisma.JobWhereInput[] = [];

  if (intent.wantsEntryLevel) {
    conditions.push(seniorityIn(["entry", "junior", "associate"]));
    for (const pattern of ENTRY_TITLE_PATTERNS) {
      conditions.push(prismaTitleContains(pattern));
    }
  }

  if (intent.wantsSeniorIc) {
    conditions.push(seniorityIn(["senior", "staff", "principal"]));
    conditions.push(prismaTitleContains("senior"));
    conditions.push(prismaTitleContains("staff"));
    conditions.push(prismaTitleContains("principal"));
  }

  if (intent.wantsManagement) {
    conditions.push(seniorityIn(["manager", "director"]));
    for (const pattern of MANAGEMENT_TITLE_PATTERNS) {
      conditions.push(prismaTitleContains(pattern));
    }
  }

  for (const target of intent.explicitSeniorityTargets) {
    conditions.push(seniorityIn([target]));
    conditions.push(prismaTitleContains(target));
  }

  return conditions;
}

function buildSpecializationConditions(intent: QueryIntentV2): Prisma.JobWhereInput[] {
  const specialization = intent.specializationIntent;
  if (!specialization) {
    return [];
  }

  const conditions: Prisma.JobWhereInput[] = [];

  switch (specialization) {
    case "backend":
      conditions.push(prismaTitleContains("backend"));
      conditions.push(prismaDescriptionContains("backend"));
      break;
    case "frontend":
      conditions.push(prismaTitleContains("frontend"));
      conditions.push(prismaTitleContains("front end"));
      conditions.push(prismaTitleContains("front-end"));
      conditions.push(prismaDescriptionContains("frontend"));
      break;
    case "fullstack":
      conditions.push(prismaTitleContains("fullstack"));
      conditions.push(prismaTitleContains("full stack"));
      conditions.push(prismaTitleContains("full-stack"));
      conditions.push(prismaDescriptionContains("full stack"));
      conditions.push(prismaDescriptionContains("fullstack"));
      break;
    case "platform":
      conditions.push(prismaTitleContains("platform engineer"));
      conditions.push(prismaTitleContains("site reliability"));
      conditions.push(prismaTitleContains("sre"));
      break;
    case "data":
      for (const pattern of DATA_TITLE_PATTERNS) {
        conditions.push(prismaTitleContains(pattern));
      }
      break;
    case "security":
      conditions.push(prismaTitleContains("security"));
      break;
    case "ai":
      conditions.push(prismaTitleContains("ai"));
      conditions.push(prismaTitleContains("machine learning"));
      break;
    default:
      break;
  }

  return conditions;
}

function buildPrimaryPhraseConditions(intent: QueryIntentV2): Prisma.JobWhereInput[] {
  const conditions: Prisma.JobWhereInput[] = [];

  if (intent.primaryRolePhrase) {
    conditions.push(prismaTitleContains(intent.primaryRolePhrase));
  }

  if (intent.titlePhraseQuery) {
    conditions.push(prismaTitleContains(intent.titlePhraseQuery));
  }

  if (intent.wantsExplicitSoftwareEngineerTitle) {
    conditions.push(prismaTitleContains("software engineer"));
    conditions.push(prismaTitleContains("swe"));
  }

  return conditions;
}

function buildTokenConditions(
  intent: QueryIntentV2,
  tier: BuildSearchCandidateFilterInput["tier"],
): Prisma.JobWhereInput[] {
  const conditions: Prisma.JobWhereInput[] = [];

  for (const token of intent.meaningfulTokens) {
    conditions.push(prismaTitleContains(token));
    if (tier === "B" || tier === "C") {
      conditions.push(prismaDescriptionContains(token));
    }
  }

  return conditions;
}

function buildBroadCategoryConditions(intent: QueryIntentV2): Prisma.JobWhereInput[] {
  if (!intent.isBroadCategoryQuery) {
    return [];
  }

  const conditions: Prisma.JobWhereInput[] = [];

  for (const token of intent.meaningfulTokens) {
    conditions.push(prismaTitleContains(token));
    conditions.push(prismaDescriptionContains(token));
  }

  if (intent.wantsBroadEngineering || intent.wantsSoftwareEngineering) {
    conditions.push(...buildRoleFamilyConditions("software_engineering"));
  }

  if (intent.roleFamilyIntent === "data") {
    conditions.push(...buildRoleFamilyConditions("data"));
  }

  if (intent.explicitlyWantsSales) {
    conditions.push(...buildRoleFamilyConditions("sales"));
  }

  return conditions;
}

function buildTierCConditions(intent: QueryIntentV2): Prisma.JobWhereInput[] {
  const conditions: Prisma.JobWhereInput[] = [];

  if (intent.wantsSoftwareEngineering || intent.wantsBroadEngineering) {
    conditions.push(...buildRoleFamilyConditions("software_engineering"));
  }

  if (intent.roleFamilyIntent === "data") {
    conditions.push(...buildRoleFamilyConditions("data"));
  }

  if (intent.explicitlyWantsSales) {
    conditions.push(...buildRoleFamilyConditions("sales"));
  }

  if (intent.wantsManagement) {
    conditions.push(...buildRoleFamilyConditions("engineering_management"));
  }

  if (intent.isTitleOrSeniorityOnlyQuery) {
    conditions.push(...buildSeniorityConditions(intent));
  }

  return conditions;
}

function dedupeConditions(conditions: Prisma.JobWhereInput[]): Prisma.JobWhereInput[] {
  const seen = new Set<string>();
  const deduped: Prisma.JobWhereInput[] = [];

  for (const condition of conditions) {
    const key = JSON.stringify(condition);
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    deduped.push(condition);
  }

  return deduped;
}

function buildRecallConditionsForIntent(
  intent: QueryIntentV2,
  tier: BuildSearchCandidateFilterInput["tier"],
): Prisma.JobWhereInput[] {
  const conditions: Prisma.JobWhereInput[] = [];

  if (intent.isBroadCategoryQuery) {
    conditions.push(...buildBroadCategoryConditions(intent));
  } else {
    conditions.push(...buildRoleFamilyConditions(intent.roleFamilyIntent));
    conditions.push(...buildSeniorityConditions(intent));
    conditions.push(...buildSpecializationConditions(intent));
    conditions.push(...buildPrimaryPhraseConditions(intent));

    const skillsCondition = skillsHasSome(intent.requestedSkills);
    if (skillsCondition) {
      conditions.push(skillsCondition);
    }

    conditions.push(...buildTokenConditions(intent, tier === "A" ? "A" : tier));
  }

  if (tier === "C") {
    conditions.push(...buildTierCConditions(intent));
  }

  return dedupeConditions(conditions);
}

function combineWhere(
  baseConstraints: Prisma.JobWhereInput[],
  recallConditions: Prisma.JobWhereInput[],
): Prisma.JobWhereInput {
  if (recallConditions.length === 0) {
    return { AND: baseConstraints };
  }

  return {
    AND: [...baseConstraints, { OR: recallConditions }],
  };
}

export function buildSearchCandidateFilter(
  input: BuildSearchCandidateFilterInput,
): SearchCandidateFilterResult {
  const baseConstraints = buildBaseConstraints(input.companySlugs, input.excludeJobIds);
  const primaryConditions = buildRecallConditionsForIntent(input.intent, input.tier);
  const unionConditions =
    input.unionIntent !== undefined
      ? buildRecallConditionsForIntent(input.unionIntent, input.tier)
      : [];

  const recallConditions = dedupeConditions([...primaryConditions, ...unionConditions]);

  return {
    tier: input.tier,
    where: combineWhere(baseConstraints, recallConditions),
  };
}

export function buildFallbackUnionIntent(fallbackQuery: string): QueryIntentV2 {
  return parseQueryIntent(buildQuerySearchText(fallbackQuery));
}

function jobMatchesPrismaTitleContains(job: JobCandidateMatchFields, phrase: string): boolean {
  return titleContainsInsensitive(job.title, phrase);
}

function jobMatchesPrismaDescriptionContains(
  job: JobCandidateMatchFields,
  phrase: string,
): boolean {
  return textFieldContains(job.description, phrase);
}

function jobMatchesRoleFamilyConditions(
  job: JobCandidateMatchFields,
  roleFamilyIntent: RoleFamilyIntent,
): boolean {
  if (roleFamilyIntent === null) {
    return false;
  }

  if (job.roleFamily === roleFamilyIntent) {
    return true;
  }

  switch (roleFamilyIntent) {
    case "software_engineering":
      return ENGINEERING_TITLE_PATTERNS.some((pattern) =>
        titleContainsInsensitive(job.title, pattern),
      );
    case "data":
      return DATA_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern));
    case "sales":
      return SALES_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern));
    case "engineering_management":
      return (
        MANAGEMENT_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern)) ||
        titleContainsInsensitive(job.title, "manager")
      );
    default:
      return false;
  }
}

function jobMatchesSeniorityConditions(job: JobCandidateMatchFields, intent: QueryIntentV2): boolean {
  if (intent.wantsEntryLevel) {
    if (job.seniority === "entry" || job.seniority === "junior" || job.seniority === "associate") {
      return true;
    }

    if (ENTRY_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern))) {
      return true;
    }
  }

  if (intent.wantsSeniorIc) {
    if (job.seniority === "senior" || job.seniority === "staff" || job.seniority === "principal") {
      return true;
    }

    if (
      titleContainsInsensitive(job.title, "senior") ||
      titleContainsInsensitive(job.title, "staff") ||
      titleContainsInsensitive(job.title, "principal")
    ) {
      return true;
    }
  }

  if (intent.wantsManagement) {
    if (job.seniority === "manager" || job.seniority === "director") {
      return true;
    }

    if (MANAGEMENT_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern))) {
      return true;
    }
  }

  for (const target of intent.explicitSeniorityTargets) {
    if (job.seniority === target || titleContainsInsensitive(job.title, target)) {
      return true;
    }
  }

  return false;
}

function jobMatchesSpecializationConditions(
  job: JobCandidateMatchFields,
  intent: QueryIntentV2,
): boolean {
  const normalizedTitle = job.title.toLowerCase();

  switch (intent.specializationIntent) {
    case "backend":
      return (
        hasBackendTitleEvidence(normalizedTitle) ||
        textFieldContains(job.description, "backend")
      );
    case "frontend":
      return (
        hasFrontendTitleEvidence(normalizedTitle) ||
        textFieldContains(job.description, "frontend") ||
        textFieldContains(job.description, "front end")
      );
    case "fullstack":
      return (
        hasFullstackTitleEvidence(normalizedTitle) ||
        textFieldContains(job.description, "full stack") ||
        textFieldContains(job.description, "fullstack")
      );
    case "platform":
      return (
        titleContainsInsensitive(job.title, "platform engineer") ||
        titleContainsInsensitive(job.title, "site reliability") ||
        titleContainsInsensitive(job.title, "sre")
      );
    case "data":
      return DATA_TITLE_PATTERNS.some((pattern) => titleContainsInsensitive(job.title, pattern));
    case "security":
      return titleContainsInsensitive(job.title, "security");
    case "ai":
      return (
        titleContainsInsensitive(job.title, "ai") ||
        titleContainsInsensitive(job.title, "machine learning")
      );
    default:
      return false;
  }
}

function jobMatchesPrimaryPhraseConditions(
  job: JobCandidateMatchFields,
  intent: QueryIntentV2,
): boolean {
  if (intent.primaryRolePhrase && titleContainsInsensitive(job.title, intent.primaryRolePhrase)) {
    return true;
  }

  if (intent.titlePhraseQuery && titleContainsInsensitive(job.title, intent.titlePhraseQuery)) {
    return true;
  }

  if (
    intent.wantsExplicitSoftwareEngineerTitle &&
    (titleContainsInsensitive(job.title, "software engineer") ||
      titleContainsInsensitive(job.title, "swe"))
  ) {
    return true;
  }

  return false;
}

function jobMatchesTokenConditions(
  job: JobCandidateMatchFields,
  intent: QueryIntentV2,
  tier: BuildSearchCandidateFilterInput["tier"],
): boolean {
  for (const token of intent.meaningfulTokens) {
    if (titleContainsInsensitive(job.title, token)) {
      return true;
    }

    if ((tier === "B" || tier === "C") && textFieldContains(job.description, token)) {
      return true;
    }
  }

  return false;
}

function jobMatchesSkillsCondition(job: JobCandidateMatchFields, intent: QueryIntentV2): boolean {
  if (intent.requestedSkills.length === 0 || job.skills.length === 0) {
    return false;
  }

  return intent.requestedSkills.some((skill) => job.skills.includes(skill));
}

function jobMatchesRecallConditionsForIntent(
  job: JobCandidateMatchFields,
  intent: QueryIntentV2,
  tier: BuildSearchCandidateFilterInput["tier"],
): boolean {
  if (intent.isBroadCategoryQuery) {
    for (const token of intent.meaningfulTokens) {
      if (
        titleContainsInsensitive(job.title, token) ||
        textFieldContains(job.description, token)
      ) {
        return true;
      }
    }

    if (intent.wantsBroadEngineering || intent.wantsSoftwareEngineering) {
      if (jobMatchesRoleFamilyConditions(job, "software_engineering")) {
        return true;
      }
    }

    if (intent.roleFamilyIntent === "data" && jobMatchesRoleFamilyConditions(job, "data")) {
      return true;
    }

    if (intent.explicitlyWantsSales && jobMatchesRoleFamilyConditions(job, "sales")) {
      return true;
    }

    return false;
  }

  if (jobMatchesRoleFamilyConditions(job, intent.roleFamilyIntent)) {
    return true;
  }

  if (jobMatchesSeniorityConditions(job, intent)) {
    return true;
  }

  if (jobMatchesSpecializationConditions(job, intent)) {
    return true;
  }

  if (jobMatchesPrimaryPhraseConditions(job, intent)) {
    return true;
  }

  if (jobMatchesSkillsCondition(job, intent)) {
    return true;
  }

  if (jobMatchesTokenConditions(job, intent, tier)) {
    return true;
  }

  if (tier === "C") {
    if (intent.wantsSoftwareEngineering || intent.wantsBroadEngineering) {
      if (jobMatchesRoleFamilyConditions(job, "software_engineering")) {
        return true;
      }
    }

    if (intent.roleFamilyIntent === "data" && jobMatchesRoleFamilyConditions(job, "data")) {
      return true;
    }

    if (intent.explicitlyWantsSales && jobMatchesRoleFamilyConditions(job, "sales")) {
      return true;
    }

    if (intent.wantsManagement && jobMatchesRoleFamilyConditions(job, "engineering_management")) {
      return true;
    }

    if (intent.isTitleOrSeniorityOnlyQuery && jobMatchesSeniorityConditions(job, intent)) {
      return true;
    }
  }

  return false;
}

/** In-memory evaluator used by recall tests to mirror Postgres candidate filters. */
export function jobMatchesSearchCandidateFilter(
  job: JobCandidateMatchFields,
  input: BuildSearchCandidateFilterInput,
): boolean {
  const intents = [input.intent];
  if (input.unionIntent !== undefined) {
    intents.push(input.unionIntent);
  }

  return intents.some((intent) => jobMatchesRecallConditionsForIntent(job, intent, input.tier));
}
