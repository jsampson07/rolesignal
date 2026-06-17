import type {
  AuditResultItem,
  QueryLabeledJudgment,
  QueryLabeledMetrics,
  RelevanceGrade,
} from "./auditTypes.js";
import type { JobRelevanceLabel } from "./auditRelevanceLabels.js";
import { normalizeAuditTitle } from "./normalizeAuditTitle.js";

const UNLABELED_REASON =
  "unlabeled in benchmark fixture; treated as not relevant for metric computation";

export function isRelevantGrade(relevance: RelevanceGrade): boolean {
  return relevance >= 1;
}

export function lookupRelevanceLabel(
  title: string,
  labelMap: ReadonlyMap<string, JobRelevanceLabel>,
): QueryLabeledJudgment {
  const label = labelMap.get(normalizeAuditTitle(title));
  if (label) {
    return {
      rank: 0,
      title,
      relevance: label.relevance,
      reason: label.reason,
      explicitlyLabeled: true,
    };
  }

  return {
    rank: 0,
    title,
    relevance: 0,
    reason: UNLABELED_REASON,
    explicitlyLabeled: false,
  };
}

function precisionAtK(judgments: readonly QueryLabeledJudgment[], k: number): number {
  const slice = judgments.slice(0, k);
  const relevantCount = slice.filter((judgment) => isRelevantGrade(judgment.relevance)).length;
  return relevantCount / k;
}

function falsePositiveRateAtK(judgments: readonly QueryLabeledJudgment[], k: number): number {
  const slice = judgments.slice(0, k);
  const irrelevantCount = slice.filter((judgment) => !isRelevantGrade(judgment.relevance)).length;
  return irrelevantCount / k;
}

function meanReciprocalRank(judgments: readonly QueryLabeledJudgment[]): number {
  for (const judgment of judgments) {
    if (isRelevantGrade(judgment.relevance)) {
      return 1 / judgment.rank;
    }
  }

  return 0;
}

function firstRelevantRank(judgments: readonly QueryLabeledJudgment[]): number | null {
  for (const judgment of judgments) {
    if (isRelevantGrade(judgment.relevance)) {
      return judgment.rank;
    }
  }

  return null;
}

export function buildQueryLabeledJudgments(
  topK: readonly AuditResultItem[],
  labelMap: ReadonlyMap<string, JobRelevanceLabel>,
): QueryLabeledJudgment[] {
  return topK.map((item) => {
    const judgment = lookupRelevanceLabel(item.title, labelMap);
    return {
      ...judgment,
      rank: item.rank,
    };
  });
}

export function computeQueryLabeledMetrics(
  topK: readonly AuditResultItem[],
  labelMap: ReadonlyMap<string, JobRelevanceLabel>,
  totalExplicitJudgments: number,
): QueryLabeledMetrics {
  const labeledJudgments = buildQueryLabeledJudgments(topK, labelMap);
  const labeledTitlesInTopK = labeledJudgments.filter((judgment) => judgment.explicitlyLabeled).length;
  const unlabeledTitlesInTopK = labeledJudgments.filter(
    (judgment) => !judgment.explicitlyLabeled,
  ).length;

  const top1 = labeledJudgments[0];

  return {
    precisionAt5: precisionAtK(labeledJudgments, 5),
    precisionAt10: precisionAtK(labeledJudgments, 10),
    falsePositiveRateAt10: falsePositiveRateAtK(labeledJudgments, 10),
    relevantInTop1: top1 !== undefined && isRelevantGrade(top1.relevance),
    firstRelevantRank: firstRelevantRank(labeledJudgments),
    mrr: meanReciprocalRank(labeledJudgments),
    labeledTitlesInTopK,
    unlabeledTitlesInTopK,
    totalExplicitJudgments,
    labeledJudgments,
  };
}

export function meanMetric(values: readonly number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
