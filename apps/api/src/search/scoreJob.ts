import { buildJobSearchText, collapseFullstackPhraseVariants, normalizeText } from "./normalize.js";
import { parseQueryIntent } from "./parseQueryIntent.js";
import {
  detectRoleFamilyConflict,
  hasSoftwareEngineeringQueryAlignment,
  hasSoftwareEngineeringTitleAlignment,
  roleFamilyConflictPenaltyLabel,
} from "./roleIntentAlignment.js";
import {
  classifySpecializationAlignment,
  adjacentSpecializationSignalLabel,
  detectSoftwareEngineeringSpecializationForBroadQuery,
  generalistFullstackAlignmentSignalLabel,
  genericSpecializationBelowThresholdPenaltyLabel,
  genericSpecializationPenaltyLabel,
  hasBackendTitleEvidence,
  hasFrontendTitleEvidence,
  hasFullstackTitleEvidence,
  isSingleSidedFullstackAdjacentEvidence,
  isSoftwareSpecializationIntent,
  missingSpecializationPenaltyLabel,
  singleSidedFullstackPenaltyLabel,
  specializationAlignmentSignalLabel,
  specializationConflictPenaltyLabel,
} from "./softwareSpecializationAlignment.js";
import { MIN_RELEVANCE_SCORE } from "./relevance.js";
import { applyExperienceAlignment } from "./scoreExperienceAlignment.js";
import { applySkillAlignment } from "./scoreSkillAlignment.js";
import type {
  EntryTitleSignalMatch,
  EntryTitleSignalStrength,
  JobForScoring,
  JobScoreResult,
  QueryIntentV2,
} from "./search.types.js";

const WEAK_SALES_OVERLAP_TOKENS = new Set(["engineer", "engineering"]);

const ENGINEERING_CATEGORY_TOKENS = new Set(["engineer", "engineering"]);
const DATA_CATEGORY_TOKENS = new Set(["data"]);
const SALES_CATEGORY_TOKENS = new Set(["sales"]);

const DATA_ROLE_TITLE_PHRASES = [
  "data scientist",
  "data science",
  "data engineer",
  "data analyst",
  "machine learning engineer",
  "ml engineer",
] as const;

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
const EXACT_BASE_ROLE_PHRASE_WITHOUT_SPEC_POINTS = 20;
export const EXACT_BASE_ROLE_PHRASE_WITHOUT_SPEC_SIGNAL =
  "exact base role phrase match without query specialization";
const ORDERED_TITLE_TOKEN_COVERAGE_MAX_POINTS = 20;
const FULL_QUERY_ORDERED_COVERAGE_MAX_POINTS = 18;
const CONTIGUOUS_TITLE_PHRASE_MATCH_POINTS = 8;
const INTERPOSED_TITLE_WORD_PENALTY_POINTS = 5;
const STRICT_ALIGNMENT_SCORE_CAP = MIN_RELEVANCE_SCORE - 1;
const EXPLICIT_SPECIALIZATION_ALIGNMENT_POINTS = 18;
const ADJACENT_SPECIALIZATION_ALIGNMENT_POINTS = 10;
const GENERALIST_FULLSTACK_ALIGNMENT_POINTS = 14;
const SINGLE_SIDED_FULLSTACK_PENALTY_POINTS = 10;
const GENERIC_SPECIALIZATION_PENALTY_POINTS = 12;

type AlignmentGatedResult = JobScoreResult & {
  scoreCap: number | null;
};

function finalizeAlignmentGatedResult(result: AlignmentGatedResult): JobScoreResult {
  const score =
    result.scoreCap !== null
      ? clampScore(Math.min(result.score, result.scoreCap))
      : clampScore(result.score);

  return {
    score,
    matchedSignals: result.matchedSignals,
    penalties: result.penalties,
  };
}

function applyScoreCap(result: AlignmentGatedResult, cap: number): AlignmentGatedResult {
  return {
    ...result,
    scoreCap: result.scoreCap === null ? cap : Math.min(result.scoreCap, cap),
    score: Math.min(result.score, cap),
  };
}

function isScoreCapActive(result: AlignmentGatedResult): boolean {
  return result.scoreCap !== null;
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

function hasDataRoleTitleAlignment(normalizedTitle: string): boolean {
  if (DATA_ROLE_TITLE_PHRASES.some((phrase) => titleContainsPhrase(normalizedTitle, phrase))) {
    return true;
  }

  return (
    titleContainsPhrase(normalizedTitle, "data") &&
    (titleContains(normalizedTitle, "scientist") ||
      titleContains(normalizedTitle, "analyst") ||
      titleContains(normalizedTitle, "engineer"))
  );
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

function requiresEntryAlignedTitleCloseness(intent: QueryIntentV2): boolean {
  return intent.wantsEntryLevel && intent.wantsSoftwareEngineering;
}

function isEntryAlignedForTitleCloseness(
  normalizedTitle: string,
  job: JobForScoring,
): boolean {
  return job.seniority === "entry" || hasEntryLevelTitleSignal(normalizedTitle);
}

function normalizeForTitleCloseness(text: string, intent: QueryIntentV2): string {
  if (intent.specializationIntent === "fullstack") {
    return collapseFullstackPhraseVariants(text);
  }

  return text;
}

function titleContainsRequestedSpecialization(
  normalizedTitle: string,
  intent: QueryIntentV2,
): boolean {
  const specialization = intent.specializationIntent;
  if (!isSoftwareSpecializationIntent(specialization)) {
    return true;
  }

  const closenessTitle = normalizeForTitleCloseness(normalizedTitle, intent);

  if (specialization === "fullstack") {
    return hasFullstackTitleEvidence(closenessTitle);
  }

  if (specialization === "frontend") {
    return hasFrontendTitleEvidence(closenessTitle);
  }

  return hasBackendTitleEvidence(closenessTitle);
}

function isExactRolePhraseWithoutSpecializationMatch(
  closenessTitle: string,
  closenessQuery: string,
  intent: QueryIntentV2,
  normalizedTitle: string,
): boolean {
  return (
    intent.hasTitleSpecialization &&
    closenessTitle === closenessQuery &&
    closenessQuery === normalizeForTitleCloseness(intent.titlePhraseQuery, intent) &&
    !titleContainsRequestedSpecialization(normalizedTitle, intent)
  );
}

function deriveSpecializationEngineerTitleQuery(
  fullTitleQuery: string,
  intent: QueryIntentV2,
): string | null {
  if (
    !isSoftwareSpecializationIntent(intent.specializationIntent) ||
    intent.specializationIntent !== "frontend" ||
    !fullTitleQuery.endsWith(" software engineer")
  ) {
    return null;
  }

  const alternate = normalizeForTitleCloseness(
    `${fullTitleQuery.slice(0, -" software engineer".length)} engineer`,
    intent,
  );

  if (!alternate || alternate === normalizeForTitleCloseness(fullTitleQuery, intent)) {
    return null;
  }

  return alternate;
}

function scoreTitleCloseness(
  normalizedQuery: string,
  normalizedTitle: string,
  intent: QueryIntentV2,
  job: JobForScoring,
  matchedSignals: string[],
  score: number,
): number {
  if (!normalizedQuery || !normalizedTitle) {
    return score;
  }

  const closenessQuery = normalizeForTitleCloseness(normalizedQuery, intent);
  const closenessTitle = normalizeForTitleCloseness(normalizedTitle, intent);

  if (closenessTitle === closenessQuery) {
    if (
      isExactRolePhraseWithoutSpecializationMatch(
        closenessTitle,
        closenessQuery,
        intent,
        normalizedTitle,
      )
    ) {
      return addSignal(
        matchedSignals,
        score,
        EXACT_BASE_ROLE_PHRASE_WITHOUT_SPEC_POINTS,
        EXACT_BASE_ROLE_PHRASE_WITHOUT_SPEC_SIGNAL,
      );
    }

    return addSignal(matchedSignals, score, EXACT_TITLE_MATCH_POINTS, "exact title match");
  }

  const allowPrefixAndCoverage =
    !requiresEntryAlignedTitleCloseness(intent) ||
    isEntryAlignedForTitleCloseness(normalizedTitle, job);

  if (
    allowPrefixAndCoverage &&
    (hasWordBoundedPrefix(closenessTitle, closenessQuery) ||
      hasWordBoundedPrefix(closenessQuery, closenessTitle))
  ) {
    if (
      intent.hasTitleSpecialization &&
      closenessQuery === normalizeForTitleCloseness(intent.titlePhraseQuery, intent) &&
      !titleContainsRequestedSpecialization(normalizedTitle, intent)
    ) {
      return addSignal(
        matchedSignals,
        score,
        BASE_ROLE_TITLE_MATCH_POINTS,
        "base role title match",
      );
    }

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
    getTitleTokens(closenessQuery),
    getTitleTokens(closenessTitle),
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

function scoreSingleFullQueryTitleCloseness(
  fullTitleQuery: string,
  normalizedTitle: string,
  intent: QueryIntentV2,
  job: JobForScoring,
  matchedSignals: string[],
  score: number,
): number {
  if (!fullTitleQuery || !normalizedTitle) {
    return score;
  }

  const closenessFullQuery = normalizeForTitleCloseness(fullTitleQuery, intent);
  const closenessTitle = normalizeForTitleCloseness(normalizedTitle, intent);

  const allowPrefixAndCoverage =
    !requiresEntryAlignedTitleCloseness(intent) ||
    isEntryAlignedForTitleCloseness(normalizedTitle, job);

  if (closenessTitle === closenessFullQuery) {
    return addSignal(
      matchedSignals,
      score,
      EXACT_FULL_TITLE_MATCH_POINTS,
      "exact full title match",
    );
  }

  if (
    allowPrefixAndCoverage &&
    hasWordBoundedPrefix(closenessTitle, closenessFullQuery)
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
    hasWordBoundedPrefix(closenessFullQuery, closenessTitle)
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
    getTitleTokens(closenessFullQuery),
    getTitleTokens(closenessTitle),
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

function scoreFullQueryTitleCloseness(
  fullTitleQuery: string,
  normalizedTitle: string,
  intent: QueryIntentV2,
  job: JobForScoring,
  matchedSignals: string[],
  score: number,
): number {
  const candidateQueries = [fullTitleQuery];
  const alternateQuery = deriveSpecializationEngineerTitleQuery(fullTitleQuery, intent);
  if (alternateQuery) {
    candidateQueries.push(alternateQuery);
  }

  let bestScore = score;
  let bestSignals: string[] = [];

  for (const candidateQuery of candidateQueries) {
    const trialSignals: string[] = [];
    const trialScore = scoreSingleFullQueryTitleCloseness(
      candidateQuery,
      normalizedTitle,
      intent,
      job,
      trialSignals,
      score,
    );

    if (trialScore > bestScore) {
      bestScore = trialScore;
      bestSignals = trialSignals;
    }
  }

  matchedSignals.push(...bestSignals);
  return bestScore;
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
  intent: QueryIntentV2,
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

function applyStrictSoftwareEngineeringAlignmentGate(
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntentV2,
  result: AlignmentGatedResult,
): AlignmentGatedResult {
  if (!intent.requiresStrictSoftwareEngineeringAlignment) {
    return result;
  }

  let score = result.score;
  const matchedSignals = [...result.matchedSignals];
  const penalties = [...result.penalties];
  const conflict = detectRoleFamilyConflict(normalizedTitle);
  const allowAmbiguousCorroboration =
    intent.wantsExplicitSoftwareEngineerTitle && !intent.requiresSpecializationAlignment;
  const acceptSpecializationAsSwe =
    intent.wantsExplicitSoftwareEngineerTitle && !intent.requiresSpecializationAlignment;
  const hasAlignment = hasSoftwareEngineeringQueryAlignment(normalizedTitle, job, {
    allowAmbiguousCorroboration,
    acceptSpecializationAsSwe,
  });

  if (conflict) {
    score = addPenalty(
      penalties,
      score,
      0,
      roleFamilyConflictPenaltyLabel(conflict),
    );
  } else if (!hasAlignment) {
    score = addPenalty(
      penalties,
      score,
      0,
      "title lacks software engineering alignment for query intent",
    );
  }

  if (conflict || !hasAlignment) {
    return applyScoreCap(
      {
        ...result,
        score: clampScore(score),
        matchedSignals,
        penalties,
      },
      STRICT_ALIGNMENT_SCORE_CAP,
    );
  }

  return {
    ...result,
    score: clampScore(score),
    matchedSignals,
    penalties,
  };
}

function applySpecializationAlignmentGate(
  job: JobForScoring,
  intent: QueryIntentV2,
  result: AlignmentGatedResult,
): AlignmentGatedResult {
  if (
    !intent.requiresSpecializationAlignment ||
    !isSoftwareSpecializationIntent(intent.specializationIntent) ||
    intent.specializationAlignmentStrictness === null
  ) {
    return result;
  }

  const specialization = intent.specializationIntent;
  const strictness = intent.specializationAlignmentStrictness;
  const normalizedTitle = normalizeText(job.title);
  const allowGeneralistSkillEvidence =
    specialization === "fullstack" &&
    intent.primaryRolePhrase !== null &&
    !intent.primaryRolePhrase.includes("engineer");
  const alignment = classifySpecializationAlignment(
    specialization,
    job,
    strictness,
    { allowGeneralistSkillEvidence },
  );

  let score = result.score;
  const matchedSignals = [...result.matchedSignals];
  const penalties = [...result.penalties];
  const entryEvidenceBlocked =
    intent.wantsEntryLevel &&
    !intent.explicitlyWantsSeniorPlus &&
    !hasEntryLevelQueryEvidence(normalizedTitle, job, intent);
  const capped = isScoreCapActive(result) || entryEvidenceBlocked;

  switch (alignment.tier) {
    case "explicit":
      if (!capped) {
        score = addSignal(
          matchedSignals,
          score,
          EXPLICIT_SPECIALIZATION_ALIGNMENT_POINTS,
          specializationAlignmentSignalLabel(specialization),
        );
      }
      break;
    case "adjacent":
      if (!capped) {
        score = addSignal(
          matchedSignals,
          score,
          ADJACENT_SPECIALIZATION_ALIGNMENT_POINTS,
          adjacentSpecializationSignalLabel(specialization),
        );
      }
      if (
        specialization === "fullstack" &&
        isSingleSidedFullstackAdjacentEvidence(alignment.evidenceSources)
      ) {
        score = addPenalty(
          penalties,
          score,
          SINGLE_SIDED_FULLSTACK_PENALTY_POINTS,
          singleSidedFullstackPenaltyLabel(),
        );
      }
      break;
    case "generalist_fullstack":
      if (!capped) {
        score = addSignal(
          matchedSignals,
          score,
          GENERALIST_FULLSTACK_ALIGNMENT_POINTS,
          generalistFullstackAlignmentSignalLabel(),
        );
      }
      break;
    case "generic_swe":
      if (strictness === "relaxed") {
        score = addPenalty(
          penalties,
          score,
          GENERIC_SPECIALIZATION_PENALTY_POINTS,
          genericSpecializationPenaltyLabel(specialization),
        );
      } else {
        score = addPenalty(
          penalties,
          score,
          0,
          genericSpecializationBelowThresholdPenaltyLabel(specialization),
        );
        return applyScoreCap(
          {
            ...result,
            score: clampScore(score),
            matchedSignals,
            penalties,
          },
          STRICT_ALIGNMENT_SCORE_CAP,
        );
      }
      break;
    case "conflict":
      score = addPenalty(
        penalties,
        score,
        0,
        specializationConflictPenaltyLabel(alignment.conflictLabel!),
      );
      return applyScoreCap(
        {
          ...result,
          score: clampScore(score),
          matchedSignals,
          penalties,
        },
        STRICT_ALIGNMENT_SCORE_CAP,
      );
    case "missing_specialization":
      score = addPenalty(
        penalties,
        score,
        0,
        missingSpecializationPenaltyLabel(specialization),
      );
      return applyScoreCap(
        {
          ...result,
          score: clampScore(score),
          matchedSignals,
          penalties,
        },
        STRICT_ALIGNMENT_SCORE_CAP,
      );
  }

  return {
    ...result,
    score: clampScore(score),
    matchedSignals,
    penalties,
  };
}

function applyDataRoleFamilyAlignmentGate(
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntentV2,
  result: AlignmentGatedResult,
): AlignmentGatedResult {
  if (intent.roleFamilyIntent !== "data") {
    return result;
  }

  const hasDataAlignment =
    job.roleFamily === "data" || hasDataRoleTitleAlignment(normalizedTitle);

  if (hasDataAlignment) {
    return result;
  }

  let score = result.score;
  const matchedSignals = [...result.matchedSignals];
  const penalties = [...result.penalties];

  score = addPenalty(
    penalties,
    score,
    0,
    "role family does not match data query intent",
  );

  return applyScoreCap(
    {
      ...result,
      score: clampScore(score),
      matchedSignals,
      penalties,
    },
    STRICT_ALIGNMENT_SCORE_CAP,
  );
}

function applyBroadSoftwareSpecializationInclusionSignal(
  job: JobForScoring,
  intent: QueryIntentV2,
  result: JobScoreResult,
): JobScoreResult {
  if (
    intent.specializationIntent !== null ||
    !intent.wantsSoftwareEngineering ||
    intent.explicitlyWantsSales ||
    !intent.wantsExplicitSoftwareEngineerTitle
  ) {
    return result;
  }

  const detected = detectSoftwareEngineeringSpecializationForBroadQuery(job);
  if (!detected) {
    return result;
  }

  if (result.matchedSignals.includes(detected.signalLabel)) {
    return result;
  }

  return {
    ...result,
    matchedSignals: [...result.matchedSignals, detected.signalLabel],
  };
}

function applyAlignmentGates(
  job: JobForScoring,
  intent: QueryIntentV2,
  normalizedTitle: string,
  result: JobScoreResult,
): JobScoreResult {
  const gated = applyDataRoleFamilyAlignmentGate(
    normalizedTitle,
    job,
    intent,
    applySpecializationAlignmentGate(
      job,
      intent,
      applyStrictSoftwareEngineeringAlignmentGate(normalizedTitle, job, intent, {
        ...result,
        scoreCap: null,
      }),
    ),
  );

  return applyBroadSoftwareSpecializationInclusionSignal(
    job,
    intent,
    finalizeAlignmentGatedResult(gated),
  );
}

function applyTitleClosenessToResult(
  job: JobForScoring,
  intent: QueryIntentV2,
  result: JobScoreResult,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const fullTitleQuery = intent.fullTitleQuery;
  const rolePhraseQuery = intent.titlePhraseQuery;
  const hasSpecialization = intent.hasTitleSpecialization;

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
  } else if (
    isSoftwareSpecializationIntent(intent.specializationIntent) &&
    intent.fullTitleQuery.endsWith(" software engineer")
  ) {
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

  return applyAlignmentGates(job, intent, normalizedTitle, {
    ...result,
    score: finalScore,
  });
}

function findEntryTitleSignal(
  normalizedTitle: string,
): EntryTitleSignalDefinition | null {
  const matches = ENTRY_TITLE_SIGNALS.filter((signal) => {
    if (!titleContainsPhrase(normalizedTitle, signal.phrase)) {
      return false;
    }

    if (signal.phrase === "associate" && !hasSoftwareEngineeringTitleAlignment(normalizedTitle)) {
      return false;
    }

    return true;
  });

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

function shouldApplySoftwareEngineeringFamilyBoost(intent: QueryIntentV2): boolean {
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

function hasEntryLevelQueryEvidence(
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntentV2,
): boolean {
  if (!intent.wantsEntryLevel || intent.explicitlyWantsSeniorPlus) {
    return true;
  }

  if (job.seniority === "entry") {
    return true;
  }

  if (hasEntryLevelTitleSignal(normalizedTitle)) {
    return true;
  }

  if (
    job.seniority === "mid" ||
    job.seniority === "senior" ||
    job.seniority === "staff" ||
    job.seniority === "principal" ||
    job.seniority === "manager" ||
    job.seniority === "director"
  ) {
    return false;
  }

  return false;
}

function applyCompoundEntrySeniorityMismatchPenalties(
  normalizedTitle: string,
  job: JobForScoring,
  intent: QueryIntentV2,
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
  intent: QueryIntentV2,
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
  intent: QueryIntentV2,
  matchedSignals: string[],
  score: number,
  entryTitleStrength: EntryTitleSignalStrength | null,
): number {
  if (
    intent.requiresSpecializationAlignment ||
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
  intent: QueryIntentV2,
  normalizedTitle: string,
  jobSearchText: string,
  matchedSignals: string[],
  score: number,
): number {
  const overlapText =
    intent.requiresStrictSoftwareEngineeringAlignment ||
    intent.requiresSpecializationAlignment ||
    (intent.wantsSeniorIc && intent.wantsSoftwareEngineering && !intent.wantsManagement)
      ? buildTitleAndMetadataSearchText(job)
      : jobSearchText;

  const tokens = intent.meaningfulTokens;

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
  intent: QueryIntentV2,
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
  intent: QueryIntentV2,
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
  intent: QueryIntentV2,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];
  const queryTokens = intent.meaningfulTokens;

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
  job: JobForScoring,
  intent: QueryIntentV2,
): JobScoreResult {
  const normalizedTitle = normalizeText(job.title);
  const titleAndMetadataText = buildTitleAndMetadataSearchText(job);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];
  const queryTokens = intent.meaningfulTokens;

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
  parsedIntent?: QueryIntentV2,
): JobScoreResult {
  const intent = parsedIntent ?? parseQueryIntent(normalizedQuery);

  if (intent.isBroadCategoryQuery) {
    return applyTitleClosenessToResult(
      job,
      intent,
      scoreBroadCategoryJob(job, intent),
    );
  }

  if (intent.isTitleOrSeniorityOnlyQuery) {
    return applyTitleClosenessToResult(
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

  if (intent.roleFamilyIntent === "data") {
    if (hasDataTitleSignals(normalizedTitle)) {
      score = addSignal(matchedSignals, score, 20, "title indicates data role");
    }

    if (job.roleFamily === "data") {
      score = addSignal(matchedSignals, score, 15, "data role family");
    }
  }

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

  return applyTitleClosenessToResult(job, intent, {
    score: clampScore(score),
    matchedSignals,
    penalties,
  });
}
