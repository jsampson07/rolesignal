import type { AuditReport, FalsePositiveCategory, QueryLabeledMetrics } from "./auditTypes.js";
import { countMonotonicityViolations, countSubsetViolations } from "./runSearchAudit.js";

function formatMetric(value: number): string {
  return value.toFixed(2);
}

function formatQueryLabeledMetricsBlock(metrics: QueryLabeledMetrics): string {
  const lines: string[] = ["### Labeled relevance", ""];
  lines.push(`- P@5: ${formatMetric(metrics.precisionAt5)}`);
  lines.push(`- P@10: ${formatMetric(metrics.precisionAt10)}`);
  lines.push(`- FPR@10: ${formatMetric(metrics.falsePositiveRateAt10)}`);
  lines.push(`- Relevant in top-1: ${metrics.relevantInTop1 ? "yes" : "no"}`);
  lines.push(
    `- First relevant rank: ${metrics.firstRelevantRank ?? "none"}`,
  );
  lines.push(`- MRR: ${formatMetric(metrics.mrr)}`);
  lines.push(
    `- Label coverage in top-K: ${metrics.labeledTitlesInTopK} labeled, ${metrics.unlabeledTitlesInTopK} unlabeled`,
  );
  lines.push(`- Total explicit judgments for query: ${metrics.totalExplicitJudgments}`);

  if (metrics.unlabeledTitlesInTopK > 0) {
    const unlabeled = metrics.labeledJudgments
      .filter((judgment) => !judgment.explicitlyLabeled)
      .map((judgment) => judgment.title);
    lines.push(`- Unlabeled titles in top-K: ${unlabeled.join(", ")}`);
  }

  lines.push("");
  return lines.join("\n");
}

function formatLabeledBenchmarkSection(report: AuditReport): string {
  if (!report.labeledMetrics) {
    return "";
  }

  const metrics = report.labeledMetrics;
  const lines: string[] = ["## Labeled relevance benchmark", ""];
  lines.push(`- Labeled queries: ${metrics.labeledQueryCount}`);
  lines.push(`- Unlabeled queries: ${metrics.unlabeledQueryCount}`);
  lines.push(`- Total explicit judgments: ${metrics.totalExplicitJudgments}`);
  lines.push(`- Mean precision@5: ${formatMetric(metrics.meanPrecisionAt5)}`);
  lines.push(`- Mean precision@10: ${formatMetric(metrics.meanPrecisionAt10)}`);
  lines.push(
    `- Mean false-positive rate@10: ${formatMetric(metrics.meanFalsePositiveRateAt10)}`,
  );
  lines.push(`- Relevant-in-top-1 rate: ${formatMetric(metrics.relevantInTop1Rate)}`);
  lines.push(`- Mean MRR: ${formatMetric(metrics.meanMrr)}`);
  lines.push("");
  lines.push(
    "Unlabeled titles in top-K are treated as not relevant for metric computation. Label coverage diagnostics are included per labeled query.",
  );
  lines.push("");
  lines.push("| Query ID | P@5 | P@10 | FPR@10 | Top-1 relevant | MRR | Labeled in top-K | Unlabeled in top-K |");
  lines.push("|---|---:|---:|---:|---|---:|---:|---:|");

  for (const queryResult of report.queries) {
    const queryMetrics = queryResult.labeledMetrics;
    if (!queryMetrics) {
      continue;
    }

    lines.push(
      `| \`${queryResult.id}\` | ${formatMetric(queryMetrics.precisionAt5)} | ${formatMetric(queryMetrics.precisionAt10)} | ${formatMetric(queryMetrics.falsePositiveRateAt10)} | ${queryMetrics.relevantInTop1 ? "yes" : "no"} | ${formatMetric(queryMetrics.mrr)} | ${queryMetrics.labeledTitlesInTopK} | ${queryMetrics.unlabeledTitlesInTopK} |`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

function formatIntentChips(report: AuditReport, queryId: string): string {
  const queryResult = report.queries.find((result) => result.id === queryId);
  if (!queryResult?.parsedIntent) {
    return queryResult?.parsedIntentSummary.roleFamilyIntent ?? "none";
  }

  const chips = [
    queryResult.parsedIntent.roleFamily?.label,
    queryResult.parsedIntent.specialization?.label,
    ...queryResult.parsedIntent.seniority.map((chip) => chip.label),
  ].filter(Boolean);

  return chips.length > 0 ? chips.join(" · ") : "none";
}

function formatFalsePositiveFlags(categories: readonly FalsePositiveCategory[]): string {
  if (categories.length === 0) {
    return "—";
  }

  return categories.join(", ");
}

function formatQuerySection(report: AuditReport, queryId: string): string {
  const queryResult = report.queries.find((result) => result.id === queryId);
  if (!queryResult) {
    return "";
  }

  const lines: string[] = [];
  lines.push(`## ${queryResult.query} (\`${queryResult.id}\`)`);
  lines.push("");
  lines.push(`**Intent:** ${formatIntentChips(report, queryId)}`);
  lines.push(`**Matches:** ${queryResult.totalMatches}`);
  lines.push("");
  lines.push("| # | Score | Title | Company | roleFamily | seniority | Flags |");
  lines.push("|---|------:|-------|---------|------------|-----------|-------|");

  for (const item of queryResult.topK) {
    const falsePositiveCategories = queryResult.falsePositives
      .filter((fp) => fp.rank === item.rank)
      .map((fp) => fp.category);
    const company = item.company ?? "—";

    lines.push(
      `| ${item.rank} | ${item.score} | ${item.title.replace(/\|/g, "\\|")} | ${company.replace(/\|/g, "\\|")} | ${item.roleFamily ?? "—"} | ${item.seniority ?? "—"} | ${formatFalsePositiveFlags(falsePositiveCategories)} |`,
    );
  }

  if (queryResult.falsePositives.length > 0) {
    lines.push("");
    lines.push("### Likely false positives (heuristic)");
    for (const falsePositive of queryResult.falsePositives) {
      lines.push(
        `- #${falsePositive.rank} ${falsePositive.title} — ${falsePositive.category} (${falsePositive.reason})`,
      );
    }
  }

  if (queryResult.labeledMetrics) {
    lines.push("");
    lines.push(formatQueryLabeledMetricsBlock(queryResult.labeledMetrics));
  }

  if (queryResult.topK.length > 0) {
    lines.push("");
    lines.push("<details><summary>Top result explainability</summary>");
    lines.push("");
    const top = queryResult.topK[0]!;
    lines.push(`**Signals:** ${top.matchedSignals.join("; ") || "none"}`);
    lines.push("");
    lines.push(`**Penalties:** ${top.penalties.join("; ") || "none"}`);
    lines.push("");
    lines.push("</details>");
  }

  lines.push("");
  return lines.join("\n");
}

function formatCrossQuerySection(report: AuditReport): string {
  const lines: string[] = ["## Cross-query analysis", ""];

  if (report.crossQuery.monotonicityChecks.length > 0) {
    lines.push("### Monotonicity checks");
    for (const check of report.crossQuery.monotonicityChecks) {
      const status = check.passed ? "pass" : "FAIL";
      lines.push(
        `- [${status}] \`${check.broadQueryId}\` (${check.broadTotalMatches}) >= \`${check.specializedQueryId}\` (${check.specializedTotalMatches})`,
      );
    }
    lines.push("");
  }

  if (report.crossQuery.pairAnalyses.length > 0) {
    lines.push("### Related query overlap (top-K Jaccard)");
    for (const pair of report.crossQuery.pairAnalyses) {
      lines.push(
        `- \`${pair.leftQueryId}\` ↔ \`${pair.rightQueryId}\`: ${pair.topKOverlapJaccard.toFixed(2)}`,
      );
      if (pair.subsetViolationTitles.length > 0) {
        lines.push(
          `  - subset violations in right query: ${pair.subsetViolationTitles.join(", ")}`,
        );
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

function formatFalsePositiveSummarySection(report: AuditReport): string {
  const lines: string[] = ["## False-positive summary (heuristic)", ""];
  lines.push(`Total flagged in top-K: ${report.falsePositiveSummary.totalFlagged}`);
  lines.push("");

  const categories = Object.entries(report.falsePositiveSummary.byCategory);
  if (categories.length === 0) {
    lines.push("No likely false positives flagged in top-K results.");
    lines.push("");
    return lines.join("\n");
  }

  lines.push("| Category | Count |");
  lines.push("|---|---:|");
  for (const [category, count] of categories.sort(([left], [right]) => left.localeCompare(right))) {
    lines.push(`| ${category} | ${count} |`);
  }

  if (report.falsePositiveSummary.examples.length > 0) {
    lines.push("");
    lines.push("### Examples");
    for (const example of report.falsePositiveSummary.examples) {
      lines.push(`- #${example.rank} ${example.title} — ${example.category}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function formatAuditReportMarkdown(report: AuditReport): string {
  const monotonicityViolations = countMonotonicityViolations(report);
  const subsetViolations = countSubsetViolations(report);
  const companySummary =
    report.corpus.companyCount !== undefined
      ? `${report.corpus.jobCount} open-job matches observed (max per query), ${report.corpus.companyCount} companies in top-K`
      : `${report.corpus.jobCount} fixture jobs`;

  const lines: string[] = [
    "# Search Relevance Audit",
    "",
    `Generated: ${report.generatedAt}`,
    `Mode: ${report.mode}`,
    `Corpus: ${companySummary}`,
    `Top-K: ${report.options.topK}`,
    "",
    "## Summary",
    "",
    `- Queries run: ${report.queries.length}`,
    `- Likely false positives flagged (top-K, heuristic): ${report.falsePositiveSummary.totalFlagged}`,
    `- Monotonicity violations: ${monotonicityViolations}`,
    `- Subset violations: ${subsetViolations}`,
  ];

  if (report.corpus.sortParityNote) {
    lines.push(`- Note: ${report.corpus.sortParityNote}`);
  }

  if (report.labeledMetrics) {
    lines.push(`- Labeled benchmark queries: ${report.labeledMetrics.labeledQueryCount}/${report.queries.length}`);
    lines.push(`- Mean precision@10: ${formatMetric(report.labeledMetrics.meanPrecisionAt10)}`);
    lines.push(`- Mean MRR: ${formatMetric(report.labeledMetrics.meanMrr)}`);
  }

  lines.push("");
  lines.push(formatFalsePositiveSummarySection(report));

  if (report.labeledMetrics) {
    lines.push(formatLabeledBenchmarkSection(report));
  }

  for (const queryResult of report.queries) {
    lines.push(formatQuerySection(report, queryResult.id));
  }

  lines.push(formatCrossQuerySection(report));

  return `${lines.join("\n").trim()}\n`;
}

export function formatAuditReportJson(report: AuditReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function buildAuditOutputBasename(report: AuditReport): string {
  const timestamp = report.generatedAt.replace(/[:.]/g, "-");
  return `search-audit-${report.mode}-${timestamp}`;
}
