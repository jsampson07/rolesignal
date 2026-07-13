import type {
  CandidateFilterTierSummary,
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

function formatTierUsage(usage: CandidateFilterTierSummary): string {
  return [
    `Tier A ${formatCount(usage.A)}`,
    `Tier B ${formatCount(usage.B)}`,
    `Tier C ${formatCount(usage.C)}`,
    `full corpus ${formatCount(usage.full_corpus)}`,
  ].join(", ");
}

function formatMethodologySection(report: SearchPerformanceReport): string {
  const lines: string[] = ["## Methodology", ""];

  lines.push(report.methodologyNote);
  lines.push("");
  lines.push(
    "Jobs scored are instrumented from search diagnostics: candidateCount × scoringPassCount. Product fallback adds a second scoring pass on the same candidate set. Performance recall fallback widens or replaces candidate generation when filters are too sparse.",
  );
  lines.push("");
  lines.push(
    `- Measurement scope: \`searchService.searchForBenchmark()\` with paginated candidate generation`,
  );
  lines.push(`- Query set: \`${report.querySet.id}\` (${formatCount(report.querySet.queryCount)} queries)`);
  lines.push(`- Iterations per query: ${formatCount(report.options.iterations)}`);
  lines.push(`- Warmup query executed: ${report.options.warmup ? "yes" : "no"}`);
  lines.push(`- Company filter: ${formatCompanyFilter(report)}`);
  lines.push(`- Jobs scored source: ${report.summary.jobsScored.derivationNote}`);
  lines.push("");

  return lines.join("\n");
}

function formatSegmentTimingsSection(report: SearchPerformanceReport): string {
  const segments = report.summary.segmentTimingsMs;
  const lines: string[] = ["## Pipeline segment timings", ""];

  lines.push(
    `- Candidate count (DB): p50 ${formatLatencyMs(segments.candidateCountMs.p50)}, p95 ${formatLatencyMs(segments.candidateCountMs.p95)}, max ${formatLatencyMs(segments.candidateCountMs.max)}`,
  );
  lines.push(
    `- Candidate fetch (DB): p50 ${formatLatencyMs(segments.candidateFetchMs.p50)}, p95 ${formatLatencyMs(segments.candidateFetchMs.p95)}, max ${formatLatencyMs(segments.candidateFetchMs.max)}`,
  );
  lines.push(
    `- Scoring (in-memory): p50 ${formatLatencyMs(segments.scoringMs.p50)}, p95 ${formatLatencyMs(segments.scoringMs.p95)}, max ${formatLatencyMs(segments.scoringMs.max)}`,
  );
  lines.push(
    `- Classification (in-memory): p50 ${formatLatencyMs(segments.classificationMs.p50)}, p95 ${formatLatencyMs(segments.classificationMs.p95)}, max ${formatLatencyMs(segments.classificationMs.max)}`,
  );
  lines.push("");

  return lines.join("\n");
}

function formatPerQueryTable(report: SearchPerformanceReport): string {
  const lines: string[] = ["## Per-query results", ""];

  lines.push(
    "| Query ID | Query | Latency (p50) | Latency (max) | Open corpus | Candidates | Jobs scored | Matches | Product fallback | Perf fallback | Tier |",
  );
  lines.push("|---|---|---:|---:|---:|---:|---:|---:|:---:|:---:|:---:|");

  for (const queryResult of report.queries) {
    lines.push(
      `| \`${queryResult.id}\` | ${queryResult.query} | ${formatLatencyMs(queryResult.latencyMs.p50)} | ${formatLatencyMs(queryResult.latencyMs.max)} | ${formatCount(queryResult.openCorpusCount)} | ${formatCount(queryResult.jobsFetched)} | ${formatCount(queryResult.jobsScored)} | ${formatCount(queryResult.totalMatches)} | ${queryResult.diagnostics.productFallbackScoringPass ? "yes" : "no"} | ${queryResult.diagnostics.performanceRecallFallbackUsed ? "yes" : "no"} | ${queryResult.diagnostics.candidateFilterTier} |`,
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
    `- Pipeline segment p50: count ${formatLatencyMs(report.summary.segmentTimingsMs.candidateCountMs.p50)}, fetch ${formatLatencyMs(report.summary.segmentTimingsMs.candidateFetchMs.p50)}, scoring ${formatLatencyMs(report.summary.segmentTimingsMs.scoringMs.p50)}, classification ${formatLatencyMs(report.summary.segmentTimingsMs.classificationMs.p50)}`,
  );
  lines.push(
    `- Jobs scored (instrumented total across executions): ${formatCount(report.summary.jobsScored.total)}`,
  );
  lines.push(
    `- Jobs scored per query: min ${formatCount(report.summary.jobsScored.minPerQuery)}, avg ${formatCount(Math.round(report.summary.jobsScored.avgPerQuery))}, max ${formatCount(report.summary.jobsScored.maxPerQuery)}`,
  );
  lines.push(
    `- Product fallback queries: ${formatCount(report.summary.fallbackActivatedQueryCount)}`,
  );
  lines.push(
    `- Performance recall fallback queries: ${formatCount(report.summary.performanceRecallFallbackQueryCount)}`,
  );
  lines.push(
    `- Candidate filter tier usage: ${formatTierUsage(report.summary.candidateFilterTierUsage)}`,
  );
  lines.push("");

  lines.push(formatMethodologySection(report));
  lines.push("## Aggregate latency", "");
  lines.push(`- ${formatLatencyStats(report.summary.latencyMs)}`);
  lines.push("");
  lines.push(formatSegmentTimingsSection(report));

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
