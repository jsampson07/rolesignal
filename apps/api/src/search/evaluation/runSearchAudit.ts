import { buildSearchQueryIntentMeta } from "../buildSearchQueryIntentMeta.js";
import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import { filterRelevantResults } from "../relevance.js";
import { scoreJob } from "../scoreJob.js";
import { jobRepository } from "../../repositories/job.repository.js";
import { searchService } from "../../services/search.service.js";
import type { JobForScoring, QueryIntentV2 } from "../search.types.js";
import {
  AUDIT_QUERIES,
  buildMonotonicityChecks,
  buildRelatedQueryPairs,
} from "./auditQuerySet.js";
import { buildFixtureCorpus, FIXTURE_CORPUS_SOURCE } from "./buildFixtureCorpus.js";
import {
  classifyAuditFalsePositives,
  summarizeFalsePositives,
} from "./classifyAuditFalsePositives.js";
import {
  countTotalExplicitJudgments,
  getRelevanceLabelMap,
  getRelevanceLabelSet,
} from "./auditRelevanceLabels.js";
import { computeQueryLabeledMetrics, meanMetric } from "./computeLabeledMetrics.js";
import type {
  AuditCorpusSummary,
  AuditParsedIntentSummary,
  AuditQueryResult,
  AuditReport,
  AuditResultItem,
  CrossQueryAnalysis,
  CrossQueryPairAnalysis,
  LabeledMetrics,
  MonotonicityCheck,
  QueryLabeledMetrics,
  RunSearchAuditOptions,
} from "./auditTypes.js";
import { AUDIT_REPORT_SCHEMA_VERSION } from "./auditTypes.js";

function fullTitleMatchRank(matchedSignals: readonly string[]): number {
  if (matchedSignals.includes("exact full title match")) {
    return 3;
  }
  if (matchedSignals.includes("near-exact full title prefix match")) {
    return 2;
  }
  if (matchedSignals.includes("base role title match")) {
    return 1;
  }
  return 0;
}

function toParsedIntentSummary(intent: QueryIntentV2): AuditParsedIntentSummary {
  return {
    roleFamilyIntent: intent.roleFamilyIntent,
    specializationIntent: intent.specializationIntent,
    queryShape: intent.queryShape,
    wantsEntryLevel: intent.wantsEntryLevel,
    wantsExplicitNewGrad: intent.wantsExplicitNewGrad,
    explicitlyWantsSeniorPlus: intent.explicitlyWantsSeniorPlus,
    wantsManagement: intent.wantsManagement,
    explicitlyWantsSales: intent.explicitlyWantsSales,
    requiresSpecializationAlignment: intent.requiresSpecializationAlignment,
    requiresStrictSoftwareEngineeringAlignment: intent.requiresStrictSoftwareEngineeringAlignment,
  };
}

function toAuditResultItems(
  results: ReadonlyArray<{
    job: {
      title: string;
      roleFamily: string | null;
      seniority: string | null;
      company?: { name: string; slug: string };
    };
    score: number;
    matchedSignals: string[];
    penalties: string[];
  }>,
  topK: number,
): AuditResultItem[] {
  return results.slice(0, topK).map((result, index) => ({
    rank: index + 1,
    title: result.job.title,
    ...(result.job.company
      ? { company: result.job.company.name, companySlug: result.job.company.slug }
      : {}),
    roleFamily: result.job.roleFamily,
    seniority: result.job.seniority,
    score: result.score,
    matchedSignals: [...result.matchedSignals],
    penalties: [...result.penalties],
  }));
}

function rankFixtureResults(
  normalizedQuery: string,
  jobs: JobForScoring[],
): Array<{
  job: JobForScoring;
  score: number;
  matchedSignals: string[];
  penalties: string[];
}> {
  return filterRelevantResults(
    jobs
      .map((job) => ({
        job,
        ...scoreJob(normalizedQuery, job),
      }))
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }

        const fullTitleRankDiff =
          fullTitleMatchRank(right.matchedSignals) - fullTitleMatchRank(left.matchedSignals);
        if (fullTitleRankDiff !== 0) {
          return fullTitleRankDiff;
        }

        return left.job.title.localeCompare(right.job.title);
      }),
  );
}

async function auditQueryOnFixtures(
  query: string,
  topK: number,
  jobs: JobForScoring[],
): Promise<AuditQueryResult> {
  const normalizedQuery = buildQuerySearchText(query);
  const intent = parseQueryIntent(normalizedQuery);
  const ranked = rankFixtureResults(normalizedQuery, jobs);

  const topKItems = toAuditResultItems(ranked, topK);

  return {
    id: "",
    query,
    parsedIntent: buildSearchQueryIntentMeta(intent) ?? null,
    parsedIntentSummary: toParsedIntentSummary(intent),
    totalMatches: ranked.length,
    topK: topKItems,
    falsePositives: classifyAuditFalsePositives(topKItems, toParsedIntentSummary(intent)),
  };
}

async function auditQueryLive(
  queryDefinitionId: string,
  query: string,
  topK: number,
  companySlugs?: string[],
): Promise<AuditQueryResult> {
  const normalizedQuery = buildQuerySearchText(query);
  const intent = parseQueryIntent(normalizedQuery);

  let response;
  try {
    response = await searchService.search(query, {
      ...(companySlugs && companySlugs.length > 0 ? { companySlugs } : {}),
      pagination: { mode: "all" },
    });
  } catch (error) {
    throw wrapLiveModeError(error);
  }

  const topKItems = toAuditResultItems(response.results, topK);

  return {
    id: queryDefinitionId,
    query,
    parsedIntent: response.meta.queryIntent ?? buildSearchQueryIntentMeta(intent) ?? null,
    parsedIntentSummary: toParsedIntentSummary(intent),
    totalMatches: response.meta.totalMatches,
    topK: topKItems,
    falsePositives: classifyAuditFalsePositives(topKItems, toParsedIntentSummary(intent)),
  };
}

function wrapLiveModeError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("connect") ||
    lower.includes("database") ||
    lower.includes("prisma") ||
    lower.includes("environment variable") ||
    lower.includes("invalid `prisma")
  ) {
    return new Error(
      [
        "Live search audit requires a configured database.",
        "Ensure DATABASE_URL is set in the repo .env and Postgres is running with migrated/seeded data.",
        `Underlying error: ${message}`,
      ].join(" "),
    );
  }

  return error instanceof Error ? error : new Error(message);
}

function jaccardSimilarity(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 && right.size === 0) {
    return 1;
  }

  const intersection = [...left].filter((value) => right.has(value)).length;
  const union = new Set([...left, ...right]).size;

  return union === 0 ? 0 : intersection / union;
}

function topKTitleSet(queryResult: AuditQueryResult, topK: number): Set<string> {
  return new Set(queryResult.topK.slice(0, topK).map((item) => item.title));
}

function buildCrossQueryAnalysis(
  queryResults: AuditQueryResult[],
  topK: number,
): CrossQueryAnalysis {
  const byId = new Map(queryResults.map((result) => [result.id, result]));
  const pairAnalyses: CrossQueryPairAnalysis[] = [];

  for (const { left, right } of buildRelatedQueryPairs()) {
    const leftResult = byId.get(left.id);
    const rightResult = byId.get(right.id);
    if (!leftResult || !rightResult) {
      continue;
    }

    const leftTitles = topKTitleSet(leftResult, topK);
    const rightTitles = topKTitleSet(rightResult, topK);
    const titlesOnlyInRight = [...rightTitles].filter((title) => !leftTitles.has(title));
    const titlesOnlyInLeft = [...leftTitles].filter((title) => !rightTitles.has(title));

    pairAnalyses.push({
      leftQueryId: left.id,
      rightQueryId: right.id,
      leftQuery: left.query,
      rightQuery: right.query,
      topKOverlapJaccard: jaccardSimilarity(leftTitles, rightTitles),
      titlesOnlyInRight,
      titlesOnlyInLeft,
      subsetViolation: titlesOnlyInRight.length > 0,
      subsetViolationTitles: titlesOnlyInRight,
    });
  }

  const monotonicityChecks: MonotonicityCheck[] = [];

  for (const { broad, specialized } of buildMonotonicityChecks()) {
    const broadResult = byId.get(broad.id);
    const specializedResult = byId.get(specialized.id);
    if (!broadResult || !specializedResult) {
      continue;
    }

    monotonicityChecks.push({
      broadQueryId: broad.id,
      specializedQueryId: specialized.id,
      broadTotalMatches: broadResult.totalMatches,
      specializedTotalMatches: specializedResult.totalMatches,
      passed: broadResult.totalMatches >= specializedResult.totalMatches,
    });
  }

  return { pairAnalyses, monotonicityChecks };
}

function attachLabeledMetrics(queryResult: AuditQueryResult): AuditQueryResult {
  const labelMap = getRelevanceLabelMap(queryResult.id);
  const labelSet = getRelevanceLabelSet(queryResult.id);
  if (!labelMap || !labelSet) {
    return queryResult;
  }

  return {
    ...queryResult,
    labeledMetrics: computeQueryLabeledMetrics(
      queryResult.topK,
      labelMap,
      labelSet.labels.length,
    ),
  };
}

function buildLabeledMetricsSummary(
  queryResults: AuditQueryResult[],
  totalAuditQueries: number,
): LabeledMetrics {
  const perQuery: Record<string, QueryLabeledMetrics> = {};
  const labeledQueryMetrics: QueryLabeledMetrics[] = [];

  for (const queryResult of queryResults) {
    if (!queryResult.labeledMetrics) {
      continue;
    }

    perQuery[queryResult.id] = queryResult.labeledMetrics;
    labeledQueryMetrics.push(queryResult.labeledMetrics);
  }

  const labeledQueryCount = labeledQueryMetrics.length;

  return {
    labeledQueryCount,
    unlabeledQueryCount: totalAuditQueries - labeledQueryCount,
    totalExplicitJudgments: countTotalExplicitJudgments(),
    meanPrecisionAt5: meanMetric(labeledQueryMetrics.map((metrics) => metrics.precisionAt5)),
    meanPrecisionAt10: meanMetric(labeledQueryMetrics.map((metrics) => metrics.precisionAt10)),
    meanFalsePositiveRateAt10: meanMetric(
      labeledQueryMetrics.map((metrics) => metrics.falsePositiveRateAt10),
    ),
    relevantInTop1Rate: meanMetric(
      labeledQueryMetrics.map((metrics) => (metrics.relevantInTop1 ? 1 : 0)),
    ),
    meanMrr: meanMetric(labeledQueryMetrics.map((metrics) => metrics.mrr)),
    perQuery,
  };
}

function buildCorpusSummary(mode: RunSearchAuditOptions["mode"], jobs?: JobForScoring[]): AuditCorpusSummary {
  if (mode === "fixtures") {
    return {
      jobCount: jobs?.length ?? buildFixtureCorpus().length,
      source: FIXTURE_CORPUS_SOURCE,
      sortParityNote:
        "Fixture mode uses the same scoreJob + fullTitleMatchRank sort as searchService, but without DB-backed JobResponse fields.",
    };
  }

  return {
    jobCount: 0,
    source: "open jobs from database via searchService.search",
  };
}

export async function runSearchAudit(options: RunSearchAuditOptions): Promise<AuditReport> {
  const fixtureJobs = options.mode === "fixtures" ? buildFixtureCorpus() : undefined;
  const queryResults: AuditQueryResult[] = [];

  for (const definition of AUDIT_QUERIES) {
    if (options.mode === "fixtures") {
      const result = await auditQueryOnFixtures(definition.query, options.topK, fixtureJobs!);
      queryResults.push({ ...result, id: definition.id });
      continue;
    }

    const result = await auditQueryLive(
      definition.id,
      definition.query,
      options.topK,
      options.companySlugs,
    );
    queryResults.push(result);
  }

  const queryResultsWithLabels = queryResults.map(attachLabeledMetrics);

  const corpus = buildCorpusSummary(options.mode, fixtureJobs);

  if (options.mode === "live") {
    try {
      const openJobs = await jobRepository.findOpenWithCompany(
        options.companySlugs && options.companySlugs.length > 0
          ? { companySlugs: options.companySlugs }
          : undefined,
      );
      corpus.jobCount = openJobs.length;
      corpus.companyCount = new Set(openJobs.map((job) => job.company.slug)).size;
    } catch (error) {
      throw wrapLiveModeError(error);
    }

    if (queryResults.every((result) => result.totalMatches === 0)) {
      corpus.sortParityNote =
        "Live audit returned zero matches for all queries. Confirm the database is seeded with open jobs.";
    }
  }

  const crossQuery = buildCrossQueryAnalysis(queryResultsWithLabels, options.topK);
  const falsePositiveSummary = summarizeFalsePositives(queryResultsWithLabels);
  const labeledMetrics = buildLabeledMetricsSummary(
    queryResultsWithLabels,
    AUDIT_QUERIES.length,
  );

  return {
    schemaVersion: AUDIT_REPORT_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    mode: options.mode,
    options: {
      topK: options.topK,
      ...(options.companySlugs && options.companySlugs.length > 0
        ? { companySlugs: options.companySlugs }
        : {}),
    },
    corpus,
    queries: queryResultsWithLabels,
    crossQuery,
    falsePositiveSummary,
    labeledMetrics,
  };
}

export function countMonotonicityViolations(report: AuditReport): number {
  return report.crossQuery.monotonicityChecks.filter((check) => !check.passed).length;
}

export function countSubsetViolations(report: AuditReport): number {
  return report.crossQuery.pairAnalyses.filter((pair) => pair.subsetViolation).length;
}
