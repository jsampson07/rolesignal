import { describe, expect, it } from "vitest";

import type { AuditResultItem } from "../auditTypes.js";
import type { JobRelevanceLabel } from "../auditRelevanceLabels.js";
import {
  buildQueryLabeledJudgments,
  computeQueryLabeledMetrics,
  isRelevantGrade,
  lookupRelevanceLabel,
  meanMetric,
} from "../computeLabeledMetrics.js";

function resultItem(
  overrides: Partial<AuditResultItem> & Pick<AuditResultItem, "rank" | "title">,
): AuditResultItem {
  return {
    roleFamily: null,
    seniority: null,
    score: 50,
    matchedSignals: [],
    penalties: [],
    ...overrides,
  };
}

function labelMap(entries: Array<[string, JobRelevanceLabel]>): Map<string, JobRelevanceLabel> {
  return new Map(entries);
}

describe("isRelevantGrade", () => {
  it("treats grades 1 and 2 as relevant", () => {
    expect(isRelevantGrade(0)).toBe(false);
    expect(isRelevantGrade(1)).toBe(true);
    expect(isRelevantGrade(2)).toBe(true);
  });
});

describe("lookupRelevanceLabel", () => {
  it("returns explicit labels when present", () => {
    const map = labelMap([
      [
        "backend engineer i",
        {
          title: "Backend Engineer I",
          relevance: 2,
          reason: "explicit backend title",
        },
      ],
    ]);

    const judgment = lookupRelevanceLabel("Backend Engineer I", map);

    expect(judgment).toMatchObject({
      title: "Backend Engineer I",
      relevance: 2,
      reason: "explicit backend title",
      explicitlyLabeled: true,
    });
  });

  it("defaults unlabeled titles to not relevant", () => {
    const judgment = lookupRelevanceLabel("Unknown Title", new Map());

    expect(judgment.relevance).toBe(0);
    expect(judgment.explicitlyLabeled).toBe(false);
  });
});

describe("computeQueryLabeledMetrics", () => {
  it("computes precision, FPR, MRR, and coverage diagnostics", () => {
    const topK = [
      resultItem({ rank: 1, title: "Relevant A" }),
      resultItem({ rank: 2, title: "Irrelevant B" }),
      resultItem({ rank: 3, title: "Relevant C" }),
      resultItem({ rank: 4, title: "Unlabeled D" }),
      resultItem({ rank: 5, title: "Irrelevant E" }),
      resultItem({ rank: 6, title: "Relevant F" }),
    ];

    const map = labelMap([
      ["relevant a", { title: "Relevant A", relevance: 2, reason: "exact" }],
      ["irrelevant b", { title: "Irrelevant B", relevance: 0, reason: "wrong family" }],
      ["relevant c", { title: "Relevant C", relevance: 1, reason: "acceptable" }],
      ["irrelevant e", { title: "Irrelevant E", relevance: 0, reason: "wrong seniority" }],
      ["relevant f", { title: "Relevant F", relevance: 1, reason: "acceptable" }],
    ]);

    const metrics = computeQueryLabeledMetrics(topK, map, 5);

    expect(metrics.precisionAt5).toBe(0.4);
    expect(metrics.precisionAt10).toBe(0.3);
    expect(metrics.falsePositiveRateAt10).toBe(0.3);
    expect(metrics.relevantInTop1).toBe(true);
    expect(metrics.firstRelevantRank).toBe(1);
    expect(metrics.mrr).toBe(1);
    expect(metrics.labeledTitlesInTopK).toBe(5);
    expect(metrics.unlabeledTitlesInTopK).toBe(1);
    expect(metrics.totalExplicitJudgments).toBe(5);
  });

  it("returns zero MRR and null first relevant rank when none are relevant", () => {
    const topK = [
      resultItem({ rank: 1, title: "Irrelevant A" }),
      resultItem({ rank: 2, title: "Irrelevant B" }),
    ];
    const map = labelMap([
      ["irrelevant a", { title: "Irrelevant A", relevance: 0, reason: "no" }],
      ["irrelevant b", { title: "Irrelevant B", relevance: 0, reason: "no" }],
    ]);

    const metrics = computeQueryLabeledMetrics(topK, map, 2);

    expect(metrics.relevantInTop1).toBe(false);
    expect(metrics.firstRelevantRank).toBeNull();
    expect(metrics.mrr).toBe(0);
  });

  it("uses MRR based on first relevant result rank", () => {
    const topK = [
      resultItem({ rank: 1, title: "Irrelevant A" }),
      resultItem({ rank: 2, title: "Irrelevant B" }),
      resultItem({ rank: 3, title: "Relevant C" }),
    ];
    const map = labelMap([
      ["irrelevant a", { title: "Irrelevant A", relevance: 0, reason: "no" }],
      ["irrelevant b", { title: "Irrelevant B", relevance: 0, reason: "no" }],
      ["relevant c", { title: "Relevant C", relevance: 1, reason: "yes" }],
    ]);

    const metrics = computeQueryLabeledMetrics(topK, map, 3);

    expect(metrics.firstRelevantRank).toBe(3);
    expect(metrics.mrr).toBeCloseTo(1 / 3);
  });
});

describe("buildQueryLabeledJudgments", () => {
  it("preserves result rank on each judgment", () => {
    const judgments = buildQueryLabeledJudgments(
      [resultItem({ rank: 4, title: "Backend Engineer I" })],
      labelMap([
        ["backend engineer i", { title: "Backend Engineer I", relevance: 2, reason: "yes" }],
      ]),
    );

    expect(judgments[0]?.rank).toBe(4);
  });
});

describe("meanMetric", () => {
  it("averages metric values", () => {
    expect(meanMetric([0.5, 1, 0.25])).toBeCloseTo(0.5833333333);
    expect(meanMetric([])).toBe(0);
  });
});
