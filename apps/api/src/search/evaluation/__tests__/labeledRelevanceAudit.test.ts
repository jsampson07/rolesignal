import { describe, expect, it } from "vitest";

import {
  AUDIT_RELEVANCE_LABELS,
  LABELED_BENCHMARK_QUERY_IDS,
} from "../auditRelevanceLabels.js";
import { buildFixtureCorpus } from "../buildFixtureCorpus.js";
import {
  formatAuditReportJson,
  formatAuditReportMarkdown,
} from "../formatAuditReport.js";
import { normalizeAuditTitle } from "../normalizeAuditTitle.js";
import { runSearchAudit } from "../runSearchAudit.js";
import { AUDIT_REPORT_SCHEMA_VERSION } from "../auditTypes.js";
import { AUDIT_QUERIES } from "../auditQuerySet.js";

describe("audit relevance label fixtures", () => {
  it("defines labels only for the benchmark query ids", () => {
    const fixtureQueryIds = AUDIT_RELEVANCE_LABELS.map((labelSet) => labelSet.queryId);

    expect(fixtureQueryIds).toEqual([...LABELED_BENCHMARK_QUERY_IDS]);
    expect(new Set(fixtureQueryIds).size).toBe(LABELED_BENCHMARK_QUERY_IDS.length);
  });

  it("references titles that exist in the fixture corpus", () => {
    const corpusTitles = new Set(
      buildFixtureCorpus().map((job) => normalizeAuditTitle(job.title)),
    );

    const missingTitles: string[] = [];

    for (const labelSet of AUDIT_RELEVANCE_LABELS) {
      for (const label of labelSet.labels) {
        const key = normalizeAuditTitle(label.title);
        if (!corpusTitles.has(key)) {
          missingTitles.push(`${labelSet.queryId}: ${label.title}`);
        }
      }
    }

    expect(missingTitles).toEqual([]);
  });
});

describe("labeled relevance audit integration", () => {
  it("includes labeled metrics for benchmark queries and leaves others unlabeled", async () => {
    const report = await runSearchAudit({ mode: "fixtures", topK: 15 });

    expect(report.schemaVersion).toBe(AUDIT_REPORT_SCHEMA_VERSION);
    expect(report.labeledMetrics).toBeDefined();
    expect(report.labeledMetrics?.labeledQueryCount).toBe(LABELED_BENCHMARK_QUERY_IDS.length);
    expect(report.labeledMetrics?.unlabeledQueryCount).toBe(
      AUDIT_QUERIES.length - LABELED_BENCHMARK_QUERY_IDS.length,
    );
    expect(report.labeledMetrics?.totalExplicitJudgments).toBeGreaterThan(0);

    for (const queryId of LABELED_BENCHMARK_QUERY_IDS) {
      const queryResult = report.queries.find((result) => result.id === queryId);
      expect(queryResult?.labeledMetrics).toBeDefined();

      const metrics = queryResult!.labeledMetrics!;
      expect(metrics.precisionAt5).toBeGreaterThanOrEqual(0);
      expect(metrics.precisionAt5).toBeLessThanOrEqual(1);
      expect(metrics.precisionAt10).toBeGreaterThanOrEqual(0);
      expect(metrics.precisionAt10).toBeLessThanOrEqual(1);
      expect(metrics.falsePositiveRateAt10).toBeGreaterThanOrEqual(0);
      expect(metrics.falsePositiveRateAt10).toBeLessThanOrEqual(1);
      expect(metrics.mrr).toBeGreaterThanOrEqual(0);
      expect(metrics.mrr).toBeLessThanOrEqual(1);
      expect(metrics.totalExplicitJudgments).toBeGreaterThan(0);
      expect(metrics.labeledTitlesInTopK + metrics.unlabeledTitlesInTopK).toBe(
        queryResult!.topK.length,
      );
    }

    const unlabeledQueryIds = AUDIT_QUERIES.map((definition) => definition.id).filter(
      (queryId) => !(LABELED_BENCHMARK_QUERY_IDS as readonly string[]).includes(queryId),
    );

    for (const queryId of unlabeledQueryIds) {
      const queryResult = report.queries.find((result) => result.id === queryId);
      expect(queryResult?.labeledMetrics).toBeUndefined();
    }
  });

  it("includes labeled benchmark sections in markdown and json output", async () => {
    const report = await runSearchAudit({ mode: "fixtures", topK: 15 });
    const markdown = formatAuditReportMarkdown(report);
    const parsed = JSON.parse(formatAuditReportJson(report)) as typeof report;

    expect(markdown).toContain("## Labeled relevance benchmark");
    expect(markdown).toContain("Mean precision@10");
    expect(markdown).toContain("### Labeled relevance");

    expect(parsed.labeledMetrics?.labeledQueryCount).toBe(LABELED_BENCHMARK_QUERY_IDS.length);
    expect(parsed.labeledMetrics?.meanPrecisionAt10).toBeGreaterThanOrEqual(0);
    expect(parsed.labeledMetrics?.meanMrr).toBeGreaterThanOrEqual(0);
    expect(Object.keys(parsed.labeledMetrics?.perQuery ?? {}).length).toBe(
      LABELED_BENCHMARK_QUERY_IDS.length,
    );
  });
});
