import { describe, expect, it } from "vitest";

import {
  buildAuditOutputBasename,
  formatAuditReportJson,
  formatAuditReportMarkdown,
} from "../formatAuditReport.js";
import { runSearchAudit } from "../runSearchAudit.js";
import { AUDIT_REPORT_SCHEMA_VERSION } from "../auditTypes.js";

describe("formatAuditReport", () => {
  it("formats fixture audit reports with expected structure", async () => {
    const report = await runSearchAudit({ mode: "fixtures", topK: 5 });
    const markdown = formatAuditReportMarkdown(report);
    const json = formatAuditReportJson(report);
    const parsed = JSON.parse(json) as typeof report;

    expect(report.schemaVersion).toBe(AUDIT_REPORT_SCHEMA_VERSION);
    expect(report.queries.length).toBeGreaterThan(0);
    expect(report.queries[0]?.topK.length).toBeLessThanOrEqual(5);

    expect(markdown).toContain("# Search Relevance Audit");
    expect(markdown).toContain("## Summary");
    expect(markdown).toContain("## Cross-query analysis");
    expect(markdown).toContain("## False-positive summary (heuristic)");
    expect(markdown).toContain("## Labeled relevance benchmark");

    expect(parsed.schemaVersion).toBe(AUDIT_REPORT_SCHEMA_VERSION);
    expect(parsed.mode).toBe("fixtures");
    expect(Array.isArray(parsed.queries)).toBe(true);
    expect(parsed.crossQuery.monotonicityChecks.length).toBeGreaterThan(0);
    expect(parsed.labeledMetrics?.labeledQueryCount).toBeGreaterThan(0);
  });

  it("builds stable output basenames from report metadata", async () => {
    const report = await runSearchAudit({ mode: "fixtures", topK: 3 });
    const basename = buildAuditOutputBasename(report);

    expect(basename.startsWith("search-audit-fixtures-")).toBe(true);
    expect(basename.includes(":")).toBe(false);
  });
});

describe("runSearchAudit fixture mode", () => {
  it("runs all audit queries without a database", async () => {
    const report = await runSearchAudit({ mode: "fixtures", topK: 10 });

    expect(report.mode).toBe("fixtures");
    expect(report.corpus.jobCount).toBeGreaterThan(0);
    expect(report.queries.every((query) => query.id.length > 0)).toBe(true);
    expect(report.queries.every((query) => query.totalMatches >= 0)).toBe(true);
    expect(report.falsePositiveSummary.totalFlagged).toBeGreaterThanOrEqual(0);
  });
});
