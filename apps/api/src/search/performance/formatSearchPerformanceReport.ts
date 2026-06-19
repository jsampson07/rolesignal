import type {
  LatencyMsStats,
  SearchPerformanceReport,
} from "./searchPerformanceTypes.js";

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function formatLatencyMs(value: number | null): string {
  if (value === null) {
    return "n/a";
  }

  if (value < 1000) {
    return `${Math.round(value)} ms`;
  }

  return `${(value / 1000).toFixed(1)} s`;
}

function formatLatencyStats(stats: LatencyMsStats): string {
  if (stats.sampleCount === 0) {
    return "n/a (no samples)";
  }

  return [
    `min ${formatLatencyMs(stats.min)}`,
    `avg ${formatLatencyMs(stats.avg)}`,
    `p50 ${formatLatencyMs(stats.p50)}`,
    `p95 ${formatLatencyMs(stats.p95)}`,
    `max ${formatLatencyMs(stats.max)}`,
    `(${formatCount(stats.sampleCount)} samples)`,
  ].join(", ");
}

function formatCompanyFilter(report: SearchPerformanceReport): string {
  if (!report.options.companySlugs || report.options.companySlugs.length === 0) {
    return "All companies";
  }

  return report.options.companySlugs.join(", ");
}

function formatMethodologySection(report: SearchPerformanceReport): string {
  const lines: string[] = ["## Methodology", ""];

  lines.push(report.methodologyNote);
  lines.push("");
  lines.push(
    "Jobs scored per query are derived from current search behavior: one full-corpus scoring pass per query, plus a second pass when fallback activates. This is not an instrumented counter inside the scoring engine.",
  );
  lines.push("");
  lines.push(`- Measurement scope: \`searchService.search()\` with \`pagination.mode = "all"\``);
  lines.push(`- Query set: \`${report.querySet.id}\` (${formatCount(report.querySet.queryCount)} queries)`);
  lines.push(`- Iterations per query: ${formatCount(report.options.iterations)}`);
  lines.push(`- Warmup query executed: ${report.options.warmup ? "yes" : "no"}`);
  lines.push(`- Company filter: ${formatCompanyFilter(report)}`);
  lines.push(
    `- Jobs scored derivation: ${report.summary.jobsScored.derivationNote}`,
  );
  lines.push("");

  return lines.join("\n");
}

function formatPerQueryTable(report: SearchPerformanceReport): string {
  const lines: string[] = ["## Per-query results", ""];

  lines.push(
    "| Query ID | Query | Latency (p50) | Latency (max) | Jobs fetched | Jobs scored | Matches | Fallback |",
  );
  lines.push("|---|---|---:|---:|---:|---:|---:|:---:|");

  for (const queryResult of report.queries) {
    lines.push(
      `| \`${queryResult.id}\` | ${queryResult.query} | ${formatLatencyMs(queryResult.latencyMs.p50)} | ${formatLatencyMs(queryResult.latencyMs.max)} | ${formatCount(queryResult.jobsFetched)} | ${formatCount(queryResult.jobsScored)} | ${formatCount(queryResult.totalMatches)} | ${queryResult.fallbackActivated ? "yes" : "no"} |`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function formatSearchPerformanceReportMarkdown(
  report: SearchPerformanceReport,
): string {
  const lines: string[] = ["# Search Performance Baseline", ""];

  lines.push(`Generated: ${report.generatedAt}`);
  lines.push(`Mode: ${report.options.mode}`);
  lines.push(`Corpus: ${formatCount(report.corpus.openJobs)} open jobs`);
  if (report.corpus.companyCount !== undefined) {
    lines.push(`Companies in corpus: ${formatCount(report.corpus.companyCount)}`);
  }
  lines.push(`Query set: ${report.querySet.id} (${formatCount(report.querySet.queryCount)} queries)`);
  lines.push(`Iterations per query: ${formatCount(report.options.iterations)}`);
  lines.push("");

  lines.push("## Executive summary", "");
  lines.push(
    `- Benchmark queries: ${formatCount(report.querySet.queryCount)} (${formatCount(report.summary.benchmarkExecutionCount)} timed executions)`,
  );
  lines.push(`- Open jobs in corpus: ${formatCount(report.corpus.openJobs)}`);
  lines.push(`- Aggregate latency: ${formatLatencyStats(report.summary.latencyMs)}`);
  lines.push(
    `- Jobs scored (derived total across executions): ${formatCount(report.summary.jobsScored.total)}`,
  );
  lines.push(
    `- Jobs scored per query: min ${formatCount(report.summary.jobsScored.minPerQuery)}, avg ${formatCount(Math.round(report.summary.jobsScored.avgPerQuery))}, max ${formatCount(report.summary.jobsScored.maxPerQuery)}`,
  );
  lines.push(
    `- Fallback-activated queries: ${formatCount(report.summary.fallbackActivatedQueryCount)}`,
  );
  lines.push("");

  lines.push(formatMethodologySection(report));
  lines.push("## Aggregate latency", "");
  lines.push(`- ${formatLatencyStats(report.summary.latencyMs)}`);
  lines.push("");

  lines.push("## Environment", "");
  lines.push(`- Node: ${report.environment.nodeVersion}`);
  lines.push(`- Platform: ${report.environment.platform}`);
  lines.push(
    `- Database configured: ${report.environment.databaseConfigured ? "yes" : "no"}`,
  );
  lines.push(`- Corpus source: ${report.corpus.source}`);
  if (report.corpus.note) {
    lines.push(`- Corpus note: ${report.corpus.note}`);
  }
  lines.push("");

  lines.push(formatPerQueryTable(report));

  return `${lines.join("\n")}\n`;
}

export function formatSearchPerformanceReportJson(
  report: SearchPerformanceReport,
): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function buildSearchPerformanceOutputBasename(
  report: SearchPerformanceReport,
): string {
  const timestamp = report.generatedAt.replace(/[:.]/g, "-");
  return `search-perf-${report.options.mode}-${timestamp}`;
}
