import { buildJobSearchText, normalizeText } from "./normalize.js";
import type { JobForScoring, JobScoreResult, QueryIntent } from "./search.types.js";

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
  "junior",
  "associate",
  "new grad",
  "new graduate",
  "early career",
  "university",
  "graduate",
  "campus",
  "engineer i",
  "level i",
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
  intent: Omit<QueryIntent, "isBroadCategoryQuery">,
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

export function parseQueryIntent(normalizedQuery: string): QueryIntent {
  const explicitlyWantsSales = containsAny(normalizedQuery, SALES_QUERY_TERMS);
  const wantsSeniorIc = containsAny(normalizedQuery, SENIOR_IC_QUERY_TERMS);
  const wantsManagement = containsAny(normalizedQuery, MANAGEMENT_QUERY_TERMS);
  const explicitlyWantsSeniorPlus = containsAny(
    normalizedQuery,
    SENIOR_PLUS_QUERY_TERMS,
  );

  const wantsSoftwareEngineering =
    !explicitlyWantsSales &&
    (containsAny(normalizedQuery, STRONG_SOFTWARE_QUERY_TERMS) ||
      containsAny(normalizedQuery, GENERIC_ENGINEERING_QUERY_TERMS));

  const wantsEntryLevel =
    containsAny(normalizedQuery, ENTRY_LEVEL_QUERY_TERMS) &&
    !explicitlyWantsSeniorPlus;

  const baseIntent = {
    wantsSoftwareEngineering,
    wantsEntryLevel,
    explicitlyWantsSeniorPlus,
    explicitlyWantsSales,
    wantsSeniorIc,
    wantsManagement,
  };

  return {
    ...baseIntent,
    isBroadCategoryQuery: isBroadCategoryQuery(normalizedQuery, baseIntent),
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
  if (titleContains(normalizedTitle, "new grad") || titleContains(normalizedTitle, "new graduate")) {
    score = addPenalty(penalties, score, 20, "title contains new grad");
  }
  if (
    titleContains(normalizedTitle, "software engineer i") ||
    titleContains(normalizedTitle, "engineer i")
  ) {
    score = addPenalty(penalties, score, 20, "title contains software engineer i");
  }
  if (titleContains(normalizedTitle, "university graduate")) {
    score = addPenalty(penalties, score, 20, "title contains university graduate");
  }
  if (titleContains(normalizedTitle, "early career")) {
    score = addPenalty(penalties, score, 20, "title contains early career");
  }
  if (titleContains(normalizedTitle, "associate")) {
    score = addPenalty(penalties, score, 15, "title contains associate");
  }
  if (titleContains(normalizedTitle, "junior")) {
    score = addPenalty(penalties, score, 15, "title contains junior");
  }
  if (titleContains(normalizedTitle, "campus") || titleContains(normalizedTitle, "swe")) {
    score = addPenalty(penalties, score, 15, "title contains campus or swe");
  }
  if (
    intent.wantsSoftwareEngineering &&
    titleContains(normalizedTitle, "backend engineer")
  ) {
    score = addPenalty(penalties, score, 15, "title contains backend engineer");
  }

  return score;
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
    return scoreBroadCategoryJob(normalizedQuery, job);
  }
  const normalizedTitle = normalizeText(job.title);
  const jobSearchText = buildJobSearchText(job);
  const matchedSignals: string[] = [];
  const penalties: string[] = [];

  let score = 0;

  if (intent.wantsSoftwareEngineering && job.roleFamily === "software_engineering") {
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
    if (titleContains(normalizedTitle, "new grad") || titleContains(normalizedTitle, "new graduate")) {
      score = addSignal(matchedSignals, score, 15, "title contains new grad");
    }
    if (
      titleContains(normalizedTitle, "software engineer i") ||
      titleContains(normalizedTitle, "engineer i")
    ) {
      score = addSignal(matchedSignals, score, 15, "title contains software engineer i");
    }
    if (titleContains(normalizedTitle, "university graduate")) {
      score = addSignal(matchedSignals, score, 15, "title contains university graduate");
    }
    if (titleContains(normalizedTitle, "early career")) {
      score = addSignal(matchedSignals, score, 15, "title contains early career");
    }
    if (titleContains(normalizedTitle, "associate")) {
      score = addSignal(matchedSignals, score, 10, "title contains associate");
    }
    if (titleContains(normalizedTitle, "junior")) {
      score = addSignal(matchedSignals, score, 10, "title contains junior");
    }
    if (titleContains(normalizedTitle, "campus") || titleContains(normalizedTitle, "swe")) {
      score = addSignal(matchedSignals, score, 10, "title contains campus or swe");
    }
    if (
      intent.wantsSoftwareEngineering &&
      titleContains(normalizedTitle, "backend engineer")
    ) {
      score = addSignal(matchedSignals, score, 10, "title contains backend engineer");
    }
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

  if (intent.wantsSoftwareEngineering && titleContains(normalizedTitle, "software engineer")) {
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

  return {
    score: clampScore(score),
    matchedSignals,
    penalties,
  };
}
