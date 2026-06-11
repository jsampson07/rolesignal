import { stripSkillTokensFromNormalizedQuery } from "../job-taxonomy/extract-job-skills.js";
import { buildJobSearchText, normalizeText } from "./normalize.js";
import { parseQuerySkills } from "./parseQuerySkills.js";
import { applyExperienceAlignment } from "./scoreExperienceAlignment.js";
import { applySkillAlignment } from "./scoreSkillAlignment.js";
import type {
  EntryTitleSignalMatch,
  EntryTitleSignalStrength,
  JobForScoring,
  JobScoreResult,
  QueryIntent,
  SeniorityTarget,
} from "./search.types.js";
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

const STRONG_SOFTWARE_QUERY_TERMS = ["software", "swe", "developer", "backend"];

const GENERIC_ENGINEERING_QUERY_TERMS = ["engineer", "engineering"];

const WEAK_SALES_OVERLAP_TOKENS = new Set(["engineer", "engineering"]);

const COMPOUND_ROLE_PHRASES = [
  "software engineer",
  "sales engineer",
  "solutions engineer",
  "data analyst",
  "data engineer",
  "backend engineer",
  "frontend engineer",
  "platform engineer",
  "site reliability engineer",
  "engineering manager",
  "full stack software engineer",
  "new grad",
  "new graduate",
  "early career",
];

const ENGINEERING_CATEGORY_TOKENS = new Set(["engineer", "engineering"]);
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

type EntryTitleSignalDefinition = EntryTitleSignalMatch & {
  compoundQueryPoints: number;
  titleOnlyQueryPoints: number;
};

const ENTRY_TITLE_SIGNALS: readonly EntryTitleSignalDefinition[] = [
  {
    phrase: "graduate software engineer",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: graduate software engineer",
  },
  {
    phrase: "university graduate",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: university graduate",
  },
  {
    phrase: "rotational program",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: rotational program",
  },
  {
    phrase: "new graduate",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: new graduate",
  },
  {
    phrase: "early career",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: early career",
  },
  {
    phrase: "early talent",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: early talent",
  },
  {
    phrase: "entry level",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: entry level",
  },
  {
    phrase: "new grad",
    strength: "explicit",
    compoundQueryPoints: 25,
    titleOnlyQueryPoints: 20,
    label: "explicit entry title: new grad",
  },
  {
    phrase: "associate",
    strength: "explicit",
    compoundQueryPoints: 20,
    titleOnlyQueryPoints: 15,
    label: "explicit entry title: associate",
  },
  {
    phrase: "junior",
    strength: "explicit",
    compoundQueryPoints: 20,
    titleOnlyQueryPoints: 15,
    label: "explicit entry title: junior",
  },
  {
    phrase: "campus",
    strength: "explicit",
    compoundQueryPoints: 20,
    titleOnlyQueryPoints: 15,
    label: "explicit entry title: campus",
  },
  {
    phrase: "software engineer i",
    strength: "inferred",
    compoundQueryPoints: 8,
    titleOnlyQueryPoints: 5,
    label: "inferred entry title: software engineer i",
  },
  {
    phrase: "backend engineer i",
    strength: "inferred",
    compoundQueryPoints: 8,
    titleOnlyQueryPoints: 5,
    label: "inferred entry title: backend engineer i",
  },
  {
    phrase: "swe i",
    strength: "inferred",
    compoundQueryPoints: 8,
    titleOnlyQueryPoints: 5,
    label: "inferred entry title: swe i",
  },
  {
    phrase: "level 1",
    strength: "inferred",
    compoundQueryPoints: 8,
    titleOnlyQueryPoints: 5,
    label: "inferred entry title: level 1",
  },
  {
    phrase: "engineer i",
    strength: "inferred",
    compoundQueryPoints: 8,
    titleOnlyQueryPoints: 5,
    label: "inferred entry title: engineer i",
  },
];

const EXACT_TITLE_MATCH_POINTS = 50;
const NEAR_EXACT_TITLE_PREFIX_POINTS = 35;
const EXACT_FULL_TITLE_MATCH_POINTS = 50;
const NEAR_EXACT_FULL_TITLE_PREFIX_POINTS = 42;
const BASE_ROLE_TITLE_MATCH_POINTS = 28;
const ORDERED_TITLE_TOKEN_COVERAGE_MAX_POINTS = 20;
const FULL_QUERY_ORDERED_COVERAGE_MAX_POINTS = 18;
const CONTIGUOUS_TITLE_PHRASE_MATCH_POINTS = 8;
const INTERPOSED_TITLE_WORD_PENALTY_POINTS = 5;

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

function isSalesAlignedJob(
  normalizedTitle: string,
  roleFamily: string | null,
): boolean {
  return (
    roleFamily === "sales" ||
    titleContains(normalizedTitle, "sales engineer") ||
    titleContains(normalizedTitle, "solutions engineer")
  );
}

function getMeaningfulQueryTokens(normalizedQuery: string): string[] {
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
  intent: QueryIntent,
): string {
  return stripSkillTokensFromNormalizedQuery(
    normalizedQuery,
    intent.requestedSkills,
  );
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

function getTitleClosenessQuery(normalizedQuery: string, intent: QueryIntent): string {
  const rolePhrase = findLongestCompoundRolePhrase(normalizedQuery);
  if (!rolePhrase) {
    const skillStripped = stripRequestedSkillsFromQuery(normalizedQuery, intent);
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

function getFullTitleClosenessQuery(normalizedQuery: string, intent: QueryIntent): string {
  const skillStripped = stripRequestedSkillsFromQuery(normalizedQuery, intent);
  return skillStripped.length > 0 ? skillStripped : normalizedQuery;
}

function queryHasTitleSpecializationBeyondRolePhrase(
  fullTitleQuery: string,
  rolePhraseQuery: string,
): boolean {
  return fullTitleQuery !== rolePhraseQuery;
}

function hasStrongFullTitleMatchSignal(matchedSignals: readonly string[]): boolean {
  return (
    matchedSignals.includes("exact full title match") ||
    matchedSignals.includes("near-exact full title prefix match")
  );
}

function hasEngineeringTitleSignals(normalizedTitle: string): boolean {
  return (
    titleContains(normalizedTitle, "engineer") ||
    titleContains(normalizedTitle, "engineering")
  );
}

function hasDataTitleSignals(normalizedTitle: string): boolean {
  return titleContains(normalizedTitle, "data");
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

  return intent.wantsEntryLevel || intent.wantsManagement || intent.wantsSeniorIc;
}

export function parseQueryIntent(normalizedQuery: string): QueryIntent {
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

  return {
    ...baseIntent,
    explicitSeniorityTargets: extractExplicitSeniorityTargets(normalizedQuery),
    isBroadCategoryQuery: isBroadCategoryQuery(normalizedQuery, baseIntent),
    isTitleOrSeniorityOnlyQuery: isTitleOrSeniorityOnlyQuery(
      normalizedQuery,
      baseIntent,
    ),
  };
}

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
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

function titleContains(normalizedTitle: string, phrase: string): boolean {
  return normalizedTitle.includes(phrase);
}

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

function getTitleTokens(text: string): string[] {
  return text.split(" ").filter(Boolean);
}

function hasWordBoundedPrefix(longer: string, prefix: string): boolean {
  return (
    longer.startsWith(prefix) &&
    (longer.length === prefix.length || longer[prefix.length] === " ")
  );
}

function getOrderedTitleTokenCoverage(
  queryTokens: readonly string[],
  titleTokens: readonly string[],
): number {
  if (queryTokens.length === 0) {
    return 0;
  }

  let titleIndex = 0;
  let matched = 0;

  for (const queryToken of queryTokens) {
    while (titleIndex < titleTokens.length && titleTokens[titleIndex] !== queryToken) {
      titleIndex++;
    }

    if (titleIndex < titleTokens.length) {
      matched++;
      titleIndex++;
    }
  }

  return matched / queryTokens.length;
}

function requiresEntryAlignedTitleCloseness(intent: QueryIntent): boolean {
  return intent.wantsEntryLevel && intent.wantsSoftwareEngineering;
}

function isEntryAlignedForTitleCloseness(
  normalizedTitle: string,
  job: JobForScoring,
): boolean {
  return job.seniority === "entry" || hasEntryLevelTitleSignal(normalizedTitle);
}

function scoreTitleCloseness(
  normalizedQuery: string,
  normalizedTitle: string,
  intent: QueryIntent,
  job: JobForScoring,
  matchedSignals: string[],
  score: number,
): number {
  if (!normalizedQuery || !normalizedTitle) {
    return score;
  }

  if (normalizedTitle === normalizedQuery) {
    return addSignal(matchedSignals, score, EXACT_TITLE_MATCH_POINTS, "exact title match");
  }

  const allowPrefixAndCoverage =
    !requiresEntryAlignedTitleCloseness(intent) ||
    isEntryAlignedForTitleCloseness(normalizedTitle, job);

  if (
    allowPrefixAndCoverage &&
    (hasWordBoundedPrefix(normalizedTitle, normalizedQuery) ||
      hasWordBoundedPrefix(normalizedQuery, normalizedTitle))
  ) {
    return addSignal(
      matchedSignals,
      score,
      NEAR_EXACT_TITLE_PREFIX_POINTS,
      "near-exact title prefix match",
    );
  }

  if (!allowPrefixAndCoverage) {
    return score;
  }

  const coverage = getOrderedTitleTokenCoverage(
    getTitleTokens(normalizedQuery),
    getTitleTokens(normalizedTitle),
  );

  if (coverage <= 0) {
    return score;
  }

  const points = Math.round(coverage * ORDERED_TITLE_TOKEN_COVERAGE_MAX_POINTS);
  if (points <= 0) {
    return score;
  }

  return addSignal(
    matchedSignals,
    score,
    points,
    `ordered title token coverage (${Math.round(coverage * 100)}%)`,
  );
}

function scoreFullQueryTitleCloseness(
  fullTitleQuery: string,
  normalizedTitle: string,
  intent: QueryIntent,
  job: JobForScoring,
  matchedSignals: string[],
  score: number,
): number {
  if (!fullTitleQuery || !normalizedTitle) {
    return score;
  }

  const allowPrefixAndCoverage =
    !requiresEntryAlignedTitleCloseness(intent) ||
    isEntryAlignedForTitleCloseness(normalizedTitle, job);

  if (normalizedTitle === fullTitleQuery) {
    return addSignal(
      matchedSignals,
      score,
      EXACT_FULL_TITLE_MATCH_POINTS,
      "exact full title match",
    );
  }

  if (
    allowPrefixAndCoverage &&
    hasWordBoundedPrefix(normalizedTitle, fullTitleQuery)
  ) {
    return addSignal(
      matchedSignals,
      score,
      NEAR_EXACT_FULL_TITLE_PREFIX_POINTS,
      "near-exact full title prefix match",
    );
  }

  if (
    allowPrefixAndCoverage &&
    hasWordBoundedPrefix(fullTitleQuery, normalizedTitle)
  ) {
    return addSignal(
      matchedSignals,
      score,
      BASE_ROLE_TITLE_MATCH_POINTS,
      "base role title match",
    );
  }

  if (!allowPrefixAndCoverage) {
    return score;
  }

  const coverage = getOrderedTitleTokenCoverage(
    getTitleTokens(fullTitleQuery),
    getTitleTokens(normalizedTitle),
  );

  if (coverage <= 0) {
    return score;
  }

  const points = Math.round(coverage * FULL_QUERY_ORDERED_COVERAGE_MAX_POINTS);
  if (points <= 0) {
    return score;
  }

  return addSignal(
    matchedSignals,
    score,
    points,
    `full query title token coverage (${Math.round(coverage * 100)}%)`,
  );
}

function getOrderedPhraseTokenPositions(
  phraseTokens: readonly string[],
  titleTokens: readonly string[],
): number[] | null {
  let titleIndex = 0;
  const positions: number[] = [];

  for (const phraseToken of phraseTokens) {
    while (titleIndex < titleTokens.length && titleTokens[titleIndex] !== phraseToken) {
      titleIndex++;
    }

    if (titleIndex >= titleTokens.length) {
      return null;
    }

    positions.push(titleIndex);
    titleIndex++;
  }

  return positions;
}

function scoreTitlePhraseSpecificity(
  titleClosenessQuery: string,
  normalizedTitle: string,
  matchedSignals: string[],
  penalties: string[],
  score: number,
): number {
  const phraseTokens = getTitleTokens(titleClosenessQuery);
  if (phraseTokens.length < 2) {
    return score;
  }

  const hasExactOrPrefixCloseness =
    matchedSignals.includes("exact title match") ||
    matchedSignals.includes("near-exact title prefix match") ||
    matchedSignals.includes("exact full title match") ||
    matchedSignals.includes("near-exact full title prefix match") ||
    matchedSignals.includes("base role title match");

  if (
    !hasExactOrPrefixCloseness &&
    titleContainsPhrase(normalizedTitle, titleClosenessQuery)
  ) {
    return addSignal(
      matchedSignals,
      score,
      CONTIGUOUS_TITLE_PHRASE_MATCH_POINTS,
      "contiguous title phrase match",
    );
  }

  const titleTokens = getTitleTokens(normalizedTitle);
  const positions = getOrderedPhraseTokenPositions(phraseTokens, titleTokens);
  if (!positions) {
    return score;
  }

  const span = positions[positions.length - 1]! - positions[0]! + 1;
  if (span > phraseTokens.length) {
    return addPenalty(
      penalties,
      score,
      INTERPOSED_TITLE_WORD_PENALTY_POINTS,
      "inserted title word between query phrase tokens",
    );
  }

  return score;
}

function qualifiesForExactTitleMaximumScore(
  normalizedTitle: string,
  fullTitleQuery: string,
  rolePhraseQuery: string,
  intent: QueryIntent,
  matchedSignals: readonly string[],
  penalties: readonly string[],
): boolean {
  if (intent.isBroadCategoryQuery || penalties.length > 0) {
    return false;
  }

  if (
    matchedSignals.includes("exact full title match") &&
    normalizedTitle === fullTitleQuery
  ) {
    return true;
  }

  if (
    matchedSignals.includes("exact title match") &&
    normalizedTitle === fullTitleQuery &&
    fullTitleQuery === rolePhraseQuery
  ) {
    return true;
  }

  return false;
}

function applyTitleClosenessToResult(
  normalizedQuery: string,
  job: JobForScoring,
  intent: QueryIntent,
  result: JobScoreResult,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const fullTitleQuery = getFullTitleClosenessQuery(normalizedQuery, intent);
  const rolePhraseQuery = getTitleClosenessQuery(normalizedQuery, intent);
  const hasSpecialization = queryHasTitleSpecializationBeyondRolePhrase(
    fullTitleQuery,
    rolePhraseQuery,
  );

  let score = result.score;

  if (hasSpecialization) {
    score = scoreFullQueryTitleCloseness(
      fullTitleQuery,
      normalizedTitle,
      intent,
      job,
      result.matchedSignals,
      score,
    );
  }

  const skipRolePhraseCloseness =
    hasSpecialization &&
    (hasStrongFullTitleMatchSignal(result.matchedSignals) ||
      (normalizedTitle === rolePhraseQuery &&
        result.matchedSignals.includes("base role title match")));

  if (!skipRolePhraseCloseness) {
    score = scoreTitleCloseness(
      rolePhraseQuery,
      normalizedTitle,
      intent,
      job,
      result.matchedSignals,
      score,
    );
  }

  const scoreAfterPhraseSpecificity = clampScore(
    scoreTitlePhraseSpecificity(
      rolePhraseQuery,
      normalizedTitle,
      result.matchedSignals,
      result.penalties,
      score,
    ),
  );

  const scoreAfterExperience = clampScore(
    applyExperienceAlignment(
      job,
      intent,
      result.matchedSignals,
      result.penalties,
      scoreAfterPhraseSpecificity,
    ),
  );

  let finalScore = clampScore(
    applySkillAlignment(
      job,
      intent,
      result.matchedSignals,
      scoreAfterExperience,
      scoreAfterExperience,
    ),
  );

  if (
    qualifiesForExactTitleMaximumScore(
      normalizedTitle,
      fullTitleQuery,
      rolePhraseQuery,
      intent,
      result.matchedSignals,
      result.penalties,
    )
  ) {
    finalScore = 100;
  }

  return {
    ...result,
    score: finalScore,
  };
}

function findEntryTitleSignal(
  normalizedTitle: string,
): EntryTitleSignalDefinition | null {
  const matches = ENTRY_TITLE_SIGNALS.filter((signal) =>
    titleContainsPhrase(normalizedTitle, signal.phrase),
  );

  if (matches.length === 0) {
    return null;
  }

  const explicitMatches = matches.filter((signal) => signal.strength === "explicit");
  const candidatePool = explicitMatches.length > 0 ? explicitMatches : matches;

  return candidatePool.sort((left, right) => right.phrase.length - left.phrase.length)[0]!;
}

function applyEntryTitleSignalToScore(
  normalizedTitle: string,
  matchedSignals: string[],
  score: number,
  pointsKey: "compoundQueryPoints" | "titleOnlyQueryPoints",
): { score: number; hasMatch: boolean; strength: EntryTitleSignalStrength | null } {
  const signal = findEntryTitleSignal(normalizedTitle);

  if (!signal) {
    return { score, hasMatch: false, strength: null };
  }

  return {
    score: addSignal(matchedSignals, score, signal[pointsKey], signal.label),
    hasMatch: true,
    strength: signal.strength,
  };
}

function shouldApplySoftwareEngineeringFamilyBoost(intent: QueryIntent): boolean {
  if (!intent.wantsSoftwareEngineering) {
    return false;
  }

  if (intent.wantsManagement && !intent.wantsSeniorIc) {
    return false;
  }

  return true;
}

function hasEntryLevelTitleSignal(normalizedTitle: string): boolean {
  if (findEntryTitleSignal(normalizedTitle) !== null) {
    return true;
  }

  return /\bintern\b/.test(normalizedTitle);
}

function applyCompoundEntrySeniorityMismatchPenalties(
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntent,
  penalties: string[],
  score: number,
): number {
  if (!intent.wantsEntryLevel || !intent.wantsSoftwareEngineering) {
    return score;
  }

  if (job.seniority === "mid") {
    return addPenalty(
      penalties,
      score,
      30,
      "mid-level seniority mismatches entry-level query",
    );
  }

  if (job.seniority === null && !hasEntryLevelTitleSignal(normalizedTitle)) {
    return addPenalty(
      penalties,
      score,
      20,
      "missing entry-level seniority and title signals",
    );
  }

  return score;
}

function applyCompoundManagementIcMismatchPenalties(
  job: JobForScoring,
  intent: QueryIntent,
  penalties: string[],
  score: number,
): number {
  if (
    intent.wantsManagement &&
    intent.wantsSoftwareEngineering &&
    !intent.wantsEntryLevel &&
    job.roleFamily === "software_engineering"
  ) {
    return addPenalty(
      penalties,
      score,
      35,
      "software engineering role family mismatches management query",
    );
  }

  return score;
}

function applyBackendEngineerRoleAlignmentSignal(
  normalizedTitle: string,
  intent: QueryIntent,
  matchedSignals: string[],
  score: number,
  entryTitleStrength: EntryTitleSignalStrength | null,
): number {
  if (
    !intent.wantsSoftwareEngineering ||
    !intent.wantsEntryLevel ||
    entryTitleStrength !== "inferred" ||
    !titleContains(normalizedTitle, "backend engineer")
  ) {
    return score;
  }

  return addSignal(
    matchedSignals,
    score,
    8,
    "backend engineer role family alignment",
  );
}

function buildTitleAndMetadataSearchText(job: JobForScoring): string {
  const parts = [job.title, job.roleFamily, job.seniority, job.location].filter(
    (part): part is string => Boolean(part),
  );

  return normalizeText(parts.join(" "));
}

function scoreTokenOverlap(
  normalizedQuery: string,
  job: JobForScoring,
  intent: QueryIntent,
  normalizedTitle: string,
  jobSearchText: string,
  matchedSignals: string[],
  score: number,
): number {
  const overlapText =
    intent.wantsSeniorIc && intent.wantsSoftwareEngineering && !intent.wantsManagement
      ? buildTitleAndMetadataSearchText(job)
      : jobSearchText;

  const tokens = normalizedQuery
    .split(" ")
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));

  let overlapPoints = 0;
  const matchedTokens: string[] = [];

  for (const token of tokens) {
    if (
      intent.explicitlyWantsSales &&
      WEAK_SALES_OVERLAP_TOKENS.has(token) &&
      !isSalesAlignedJob(normalizedTitle, job.roleFamily)
    ) {
      continue;
    }

    if (overlapText.includes(token)) {
      matchedTokens.push(token);
      overlapPoints += 1;
    }
  }

  if (matchedTokens.length === 0) {
    return score;
  }

  const cappedPoints = Math.min(overlapPoints, 10);
  matchedSignals.push(`query overlap: ${matchedTokens.join(", ")}`);
  return score + cappedPoints;
}

function applyEntryTitlePenaltiesForSeniorIcQuery(
  normalizedTitle: string,
  intent: QueryIntent,
  penalties: string[],
  score: number,
): number {
  const entryTitleSignal = findEntryTitleSignal(normalizedTitle);
  if (entryTitleSignal?.strength === "explicit") {
    score = addPenalty(
      penalties,
      score,
      20,
      `${entryTitleSignal.label} mismatches senior query`,
    );
  } else if (entryTitleSignal?.strength === "inferred") {
    score = addPenalty(
      penalties,
      score,
      15,
      `${entryTitleSignal.label} mismatches senior query`,
    );
  }

  if (
    intent.wantsSoftwareEngineering &&
    titleContains(normalizedTitle, "backend engineer")
  ) {
    score = addPenalty(penalties, score, 15, "title contains backend engineer");
  }

  return score;
}

function applyTitleOrSeniorityConflictPenalties(
  normalizedQuery: string,
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntent,
  penalties: string[],
  score: number,
): number {
  if (intent.wantsEntryLevel) {
    if (job.seniority === "senior") {
      score = addPenalty(penalties, score, 35, "senior seniority");
    }
    if (job.seniority === "staff" || job.seniority === "principal") {
      score = addPenalty(penalties, score, 40, `${job.seniority} seniority`);
    }
    if (job.seniority === "manager" || job.seniority === "director") {
      score = addPenalty(penalties, score, 45, `${job.seniority} seniority`);
    }

    if (titleContains(normalizedTitle, "senior")) {
      score = addPenalty(penalties, score, 25, "title contains senior");
    }
    if (titleContains(normalizedTitle, "staff")) {
      score = addPenalty(penalties, score, 25, "title contains staff");
    }
    if (titleContains(normalizedTitle, "principal")) {
      score = addPenalty(penalties, score, 25, "title contains principal");
    }
    if (titleContains(normalizedTitle, "manager")) {
      score = addPenalty(penalties, score, 25, "title contains manager");
    }
    if (titleContains(normalizedTitle, "director")) {
      score = addPenalty(penalties, score, 25, "title contains director");
    }
  }

  if (intent.explicitSeniorityTargets.includes("director")) {
    if (job.seniority === "entry") {
      score = addPenalty(
        penalties,
        score,
        45,
        "entry-level seniority mismatches director query",
      );
    }
    if (job.seniority === "senior") {
      score = addPenalty(
        penalties,
        score,
        35,
        "senior seniority mismatches director query",
      );
    }
    if (job.seniority === "staff" || job.seniority === "principal") {
      score = addPenalty(
        penalties,
        score,
        40,
        `${job.seniority} seniority mismatches director query`,
      );
    }
    if (job.seniority === "manager") {
      score = addPenalty(
        penalties,
        score,
        25,
        "manager seniority mismatches director query",
      );
    }
  }

  if (intent.wantsSeniorIc && !intent.wantsManagement) {
    if (job.seniority === "entry") {
      score = addPenalty(
        penalties,
        score,
        30,
        "entry-level seniority mismatches senior query",
      );
    }

    score = applyEntryTitlePenaltiesForSeniorIcQuery(
      normalizedTitle,
      intent,
      penalties,
      score,
    );

    if (job.seniority === "manager" || job.seniority === "director") {
      score = addPenalty(
        penalties,
        score,
        35,
        `${job.seniority} seniority mismatches individual-contributor senior query`,
      );
    }

    if (
      titleContains(normalizedTitle, "manager") ||
      titleContains(normalizedTitle, "director")
    ) {
      score = addPenalty(penalties, score, 25, "title indicates management role");
    }

    if (
      queryContains(normalizedQuery, "senior") &&
      !queryContains(normalizedQuery, "staff") &&
      (job.seniority === "staff" || job.seniority === "principal")
    ) {
      score = addPenalty(
        penalties,
        score,
        15,
        `${job.seniority} seniority is adjacent but not an exact senior match`,
      );
    }
  }

  return score;
}

function scoreTitleOrSeniorityOnlyJob(
  normalizedQuery: string,
  job: JobForScoring,
  intent: QueryIntent,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];
  const queryTokens = getMeaningfulQueryTokens(normalizedQuery);

  let score = 0;
  let hasRelevance = false;

  const titleMatchedTokens: string[] = [];
  for (const token of queryTokens) {
    if (normalizedTitle.includes(token)) {
      titleMatchedTokens.push(token);
    }
  }

  if (titleMatchedTokens.length > 0) {
    matchedSignals.push(`title overlap: ${titleMatchedTokens.join(", ")}`);
    score += Math.min(titleMatchedTokens.length * 12, 24);
    hasRelevance = true;
  }

  for (const target of intent.explicitSeniorityTargets) {
    if (job.seniority === target) {
      score = addSignal(
        matchedSignals,
        score,
        25,
        `${target} seniority matches query`,
      );
      hasRelevance = true;
    }
  }

  if (intent.wantsEntryLevel) {
    const entryTitle = applyEntryTitleSignalToScore(
      normalizedTitle,
      matchedSignals,
      score,
      "titleOnlyQueryPoints",
    );
    score = entryTitle.score;
    if (entryTitle.hasMatch) {
      hasRelevance = true;
    }
  }

  if (intent.wantsManagement) {
    for (const target of intent.explicitSeniorityTargets) {
      if (
        (target === "director" || target === "manager") &&
        titleContains(normalizedTitle, target)
      ) {
        score = addSignal(
          matchedSignals,
          score,
          15,
          `title contains ${target}`,
        );
        hasRelevance = true;
      }
    }
  }

  if (intent.wantsSeniorIc && !intent.wantsManagement) {
    if (queryContains(normalizedQuery, "senior") && job.seniority === "senior") {
      score = addSignal(
        matchedSignals,
        score,
        25,
        "senior seniority matches query",
      );
      hasRelevance = true;
    }
    if (queryContains(normalizedQuery, "staff") && job.seniority === "staff") {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "staff seniority matches query",
      );
      hasRelevance = true;
    }
    if (
      queryContains(normalizedQuery, "principal") &&
      job.seniority === "principal"
    ) {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "principal seniority matches query",
      );
      hasRelevance = true;
    }
    if (queryContains(normalizedQuery, "senior") && titleContains(normalizedTitle, "senior")) {
      score = addSignal(matchedSignals, score, 10, "title contains senior");
      hasRelevance = true;
    }
  }

  score = applyTitleOrSeniorityConflictPenalties(
    normalizedQuery,
    normalizedTitle,
    job,
    intent,
    penalties,
    score,
  );

  if (!hasRelevance) {
    score = addPenalty(penalties, score, 30, "no title or seniority match");
  }

  return {
    score: clampScore(score),
    matchedSignals,
    penalties,
  };
}

function scoreBroadCategoryJob(
  normalizedQuery: string,
  job: JobForScoring,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const titleAndMetadataText = buildTitleAndMetadataSearchText(job);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];
  const queryTokens = getMeaningfulQueryTokens(normalizedQuery);

  let score = 0;
  let hasCategoryRelevance = false;

  const titleMatchedTokens: string[] = [];
  let titleOverlapPoints = 0;
  for (const token of queryTokens) {
    if (normalizedTitle.includes(token)) {
      titleMatchedTokens.push(token);
      titleOverlapPoints += 12;
      hasCategoryRelevance = true;
    }
  }

  if (titleMatchedTokens.length > 0) {
    matchedSignals.push(`title overlap: ${titleMatchedTokens.join(", ")}`);
    score += Math.min(titleOverlapPoints, 24);
  }

  const engineeringQuery = queryTokens.some((token) =>
    ENGINEERING_CATEGORY_TOKENS.has(token),
  );
  const dataQuery = queryTokens.some((token) => DATA_CATEGORY_TOKENS.has(token));
  const salesQuery = queryTokens.some((token) => SALES_CATEGORY_TOKENS.has(token));

  if (engineeringQuery) {
    if (hasEngineeringTitleSignals(normalizedTitle)) {
      score = addSignal(matchedSignals, score, 20, "title indicates engineering role");
      hasCategoryRelevance = true;
    }

    if (job.roleFamily === "software_engineering") {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "software engineering role family",
      );
      hasCategoryRelevance = true;
    }

    if (
      job.roleFamily === "engineering_management" &&
      hasEngineeringTitleSignals(normalizedTitle)
    ) {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "engineering management role family",
      );
      hasCategoryRelevance = true;
    }

    if (!hasCategoryRelevance) {
      score = addPenalty(
        penalties,
        score,
        30,
        "no engineering title or category match",
      );
    }

    if (isSalesAlignedJob(normalizedTitle, job.roleFamily)) {
      score = addPenalty(penalties, score, 40, "sales role mismatches engineering query");
    }
  } else if (dataQuery) {
    if (hasDataTitleSignals(normalizedTitle)) {
      score = addSignal(matchedSignals, score, 20, "title indicates data role");
      hasCategoryRelevance = true;
    }

    if (job.roleFamily === "data") {
      score = addSignal(matchedSignals, score, 15, "data role family");
      hasCategoryRelevance = true;
    }

    if (!hasCategoryRelevance) {
      score = addPenalty(
        penalties,
        score,
        30,
        "no data title or category match",
      );
    }
  } else if (salesQuery) {
    if (isSalesAlignedJob(normalizedTitle, job.roleFamily)) {
      score = addSignal(matchedSignals, score, 25, "sales role family");
      hasCategoryRelevance = true;
    }

    if (
      titleContains(normalizedTitle, "sales engineer") ||
      titleContains(normalizedTitle, "solutions engineer")
    ) {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "title indicates sales or solutions engineering",
      );
      hasCategoryRelevance = true;
    }

    if (!hasCategoryRelevance) {
      score = addPenalty(
        penalties,
        score,
        30,
        "no sales title or category match",
      );
    }

    if (job.roleFamily === "software_engineering") {
      score = addPenalty(
        penalties,
        score,
        25,
        "software engineering role family mismatches sales query",
      );
    }
  } else {
    for (const token of queryTokens) {
      if (titleAndMetadataText.includes(token)) {
        score = addSignal(
          matchedSignals,
          score,
          10,
          `category overlap: ${token}`,
        );
        hasCategoryRelevance = true;
      }
    }

    if (!hasCategoryRelevance) {
      score = addPenalty(
        penalties,
        score,
        30,
        "no title or category match",
      );
    }
  }

  return {
    score: clampScore(score),
    matchedSignals,
    penalties,
  };
}

export function scoreJob(
  normalizedQuery: string,
  job: JobForScoring,
): JobScoreResult {
  const intent = parseQueryIntent(normalizedQuery);

  if (intent.isBroadCategoryQuery) {
    return applyTitleClosenessToResult(
      normalizedQuery,
      job,
      intent,
      scoreBroadCategoryJob(normalizedQuery, job),
    );
  }

  if (intent.isTitleOrSeniorityOnlyQuery) {
    return applyTitleClosenessToResult(
      normalizedQuery,
      job,
      intent,
      scoreTitleOrSeniorityOnlyJob(normalizedQuery, job, intent),
    );
  }

  const normalizedTitle = normalizeText(job.title);
  const jobSearchText = buildJobSearchText(job);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];

  let score = 0;

  if (
    shouldApplySoftwareEngineeringFamilyBoost(intent) &&
    job.roleFamily === "software_engineering"
  ) {
    score = addSignal(
      matchedSignals,
      score,
      25,
      "software engineering role family",
    );
  }

  if (intent.wantsEntryLevel && job.seniority === "entry") {
    score = addSignal(matchedSignals, score, 25, "entry-level seniority");
  }

  if (intent.wantsEntryLevel) {
    const entryTitle = applyEntryTitleSignalToScore(
      normalizedTitle,
      matchedSignals,
      score,
      "compoundQueryPoints",
    );
    score = entryTitle.score;
    score = applyBackendEngineerRoleAlignmentSignal(
      normalizedTitle,
      intent,
      matchedSignals,
      score,
      entryTitle.strength,
    );
  }

  if (
    intent.wantsSoftwareEngineering &&
    intent.wantsSeniorIc &&
    job.roleFamily === "software_engineering"
  ) {
    if (queryContains(normalizedQuery, "senior") && job.seniority === "senior") {
      score = addSignal(
        matchedSignals,
        score,
        25,
        "senior seniority matches query",
      );
    }
    if (queryContains(normalizedQuery, "staff") && job.seniority === "staff") {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "staff seniority matches query",
      );
    }
    if (queryContains(normalizedQuery, "principal") && job.seniority === "principal") {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "principal seniority matches query",
      );
    }
    if (queryContains(normalizedQuery, "senior") && titleContains(normalizedTitle, "senior")) {
      score = addSignal(matchedSignals, score, 10, "title contains senior");
    }
  }

  if (
    intent.wantsSoftwareEngineering &&
    intent.wantsManagement &&
    job.roleFamily === "engineering_management"
  ) {
    score = addSignal(
      matchedSignals,
      score,
      25,
      "engineering management role family matches query",
    );
    if (job.seniority === "manager" || job.seniority === "director") {
      score = addSignal(
        matchedSignals,
        score,
        20,
        `${job.seniority} seniority matches management query`,
      );
    }
  }

  if (
    intent.wantsExplicitSoftwareEngineerTitle &&
    titleContains(normalizedTitle, "software engineer")
  ) {
    score = addSignal(matchedSignals, score, 5, "title contains software engineer");
  }

  if (intent.explicitlyWantsSales) {
    if (job.roleFamily === "sales") {
      score = addSignal(matchedSignals, score, 25, "sales role family");
    }
    if (
      titleContains(normalizedTitle, "sales engineer") ||
      titleContains(normalizedTitle, "solutions engineer")
    ) {
      score = addSignal(
        matchedSignals,
        score,
        15,
        "title indicates sales or solutions engineering",
      );
    }
  }

  score = scoreTokenOverlap(
    normalizedQuery,
    job,
    intent,
    normalizedTitle,
    jobSearchText,
    matchedSignals,
    score,
  );

  score = applyCompoundEntrySeniorityMismatchPenalties(
    normalizedTitle,
    job,
    intent,
    penalties,
    score,
  );

  score = applyCompoundManagementIcMismatchPenalties(job, intent, penalties, score);

  if (intent.wantsEntryLevel && !intent.explicitlyWantsSeniorPlus) {
    if (job.seniority === "senior") {
      score = addPenalty(penalties, score, 35, "senior seniority");
    }
    if (job.seniority === "staff" || job.seniority === "principal") {
      score = addPenalty(
        penalties,
        score,
        40,
        `${job.seniority} seniority`,
      );
    }
    if (job.seniority === "manager" || job.seniority === "director") {
      score = addPenalty(
        penalties,
        score,
        45,
        `${job.seniority} seniority`,
      );
    }

    if (titleContains(normalizedTitle, "senior")) {
      score = addPenalty(penalties, score, 25, "title contains senior");
    }
    if (titleContains(normalizedTitle, "staff")) {
      score = addPenalty(penalties, score, 25, "title contains staff");
    }
    if (titleContains(normalizedTitle, "principal")) {
      score = addPenalty(penalties, score, 25, "title contains principal");
    }
    if (titleContains(normalizedTitle, "manager")) {
      score = addPenalty(penalties, score, 25, "title contains manager");
    }
    if (titleContains(normalizedTitle, "director")) {
      score = addPenalty(penalties, score, 25, "title contains director");
    }
  }

  if (
    intent.wantsSoftwareEngineering &&
    intent.wantsSeniorIc &&
    !intent.wantsEntryLevel
  ) {
    if (job.seniority === "entry") {
      score = addPenalty(
        penalties,
        score,
        30,
        "entry-level seniority mismatches senior query",
      );
    }

    score = applyEntryTitlePenaltiesForSeniorIcQuery(
      normalizedTitle,
      intent,
      penalties,
      score,
    );

    if (
      queryContains(normalizedQuery, "senior") &&
      !queryContains(normalizedQuery, "staff") &&
      (job.seniority === "staff" || job.seniority === "principal")
    ) {
      score = addPenalty(
        penalties,
        score,
        15,
        `${job.seniority} seniority is adjacent but not an exact senior match`,
      );
    }
  }

  if (job.roleFamily === "engineering_management" && !intent.wantsManagement) {
    score = addPenalty(penalties, score, 45, "engineering management role family");
  }

  if (
    intent.wantsSoftwareEngineering &&
    intent.wantsSeniorIc &&
    !intent.wantsManagement &&
    (job.seniority === "manager" || job.seniority === "director")
  ) {
    score = addPenalty(
      penalties,
      score,
      35,
      `${job.seniority} seniority mismatches individual-contributor senior query`,
    );
  }

  if (
    intent.wantsSoftwareEngineering &&
    intent.wantsSeniorIc &&
    !intent.wantsManagement &&
    (titleContains(normalizedTitle, "manager") || titleContains(normalizedTitle, "director"))
  ) {
    score = addPenalty(penalties, score, 25, "title indicates management role");
  }

  if (!intent.explicitlyWantsSales) {
    if (job.roleFamily === "sales") {
      score = addPenalty(penalties, score, 50, "sales role family");
    }
    if (
      titleContains(normalizedTitle, "sales engineer") ||
      titleContains(normalizedTitle, "solutions engineer")
    ) {
      score = addPenalty(penalties, score, 50, "title indicates sales or solutions engineering");
    }
  }

  if (intent.explicitlyWantsSales) {
    if (job.roleFamily === "software_engineering") {
      score = addPenalty(
        penalties,
        score,
        25,
        "software engineering role family mismatches sales query",
      );
    }
    if (titleContains(normalizedTitle, "software engineer")) {
      score = addPenalty(
        penalties,
        score,
        15,
        "title indicates software engineering",
      );
    }
  }

  if (
    intent.wantsSoftwareEngineering &&
    job.roleFamily !== null &&
    job.roleFamily !== "software_engineering" &&
    !intent.explicitlyWantsSales &&
    !intent.explicitlyWantsSeniorPlus
  ) {
    score = addPenalty(
      penalties,
      score,
      20,
      "role family does not match software engineering intent",
    );
  }

  return applyTitleClosenessToResult(normalizedQuery, job, intent, {
    score: clampScore(score),
    matchedSignals,
    penalties,
  });
}
