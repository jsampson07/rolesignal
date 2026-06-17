import type { AuditReport, FalsePositiveCategory } from "./auditTypes.js";
import { countMonotonicityViolations, countSubsetViolations } from "./runSearchAudit.js";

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

  lines.push("");
  lines.push(formatFalsePositiveSummarySection(report));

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
