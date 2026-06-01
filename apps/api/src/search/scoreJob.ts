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

const SENIOR_PLUS_QUERY_TERMS = [
  "senior",
  "staff",
  "principal",
  "manager",
  "director",
  "management",
  "engineering manager",
  "engineering management",
];

const SALES_QUERY_TERMS = ["sales engineer", "solutions engineer", "pre sales", "presales"];

const SOFTWARE_ENGINEERING_QUERY_TERMS = [
  "software",
  "swe",
  "developer",
  "engineering",
  "engineer",
  "backend",
];

function containsAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

export function parseQueryIntent(normalizedQuery: string): QueryIntent {
  const explicitlyWantsSales = containsAny(normalizedQuery, SALES_QUERY_TERMS);
  const explicitlyWantsSeniorPlus = containsAny(
    normalizedQuery,
    SENIOR_PLUS_QUERY_TERMS,
  );

  const wantsSoftwareEngineering =
    containsAny(normalizedQuery, SOFTWARE_ENGINEERING_QUERY_TERMS) &&
    !explicitlyWantsSales;

  const wantsEntryLevel =
    containsAny(normalizedQuery, ENTRY_LEVEL_QUERY_TERMS) &&
    !explicitlyWantsSeniorPlus;

  return {
    wantsSoftwareEngineering,
    wantsEntryLevel,
    explicitlyWantsSeniorPlus,
    explicitlyWantsSales,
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

function scoreTokenOverlap(
  normalizedQuery: string,
  jobSearchText: string,
  matchedSignals: string[],
  score: number,
): number {
  const tokens = normalizedQuery
    .split(" ")
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));

  let overlapPoints = 0;
  const matchedTokens: string[] = [];

  for (const token of tokens) {
    if (jobSearchText.includes(token)) {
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

export function scoreJob(
  normalizedQuery: string,
  job: JobForScoring,
): JobScoreResult {
  const intent = parseQueryIntent(normalizedQuery);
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

  if (intent.wantsSoftwareEngineering && titleContains(normalizedTitle, "software engineer")) {
    score = addSignal(matchedSignals, score, 5, "title contains software engineer");
  }

  score = scoreTokenOverlap(normalizedQuery, jobSearchText, matchedSignals, score);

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

  if (job.roleFamily === "engineering_management" && !intent.explicitlyWantsSeniorPlus) {
    score = addPenalty(penalties, score, 45, "engineering management role family");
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
