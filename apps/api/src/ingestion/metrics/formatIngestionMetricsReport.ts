import type { IngestionMetricsReport } from "./ingestionMetricsTypes.js";
import {
  groupCountsToSortedEntries,
} from "./aggregateIngestionMetrics.js";

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function formatRate(value: number | null): string {
  if (value === null) {
    return "n/a";
  }

  return `${(value * 100).toFixed(1)}%`;
}

function formatDurationMs(value: number | null): string {
  if (value === null) {
    return "n/a";
  }

  if (value < 1000) {
    return `${Math.round(value)} ms`;
  }

  return `${(value / 1000).toFixed(1)} s`;
}

function formatDurationStats(
  stats: IngestionMetricsReport["ingestionRuns"]["durationMs"],
): string {
  if (stats.sampleCount === 0) {
    return "n/a (no finished runs)";
  }

  return `min ${formatDurationMs(stats.min)}, avg ${formatDurationMs(stats.avg)}, max ${formatDurationMs(stats.max)} (${formatCount(stats.sampleCount)} runs)`;
}

function formatCountTable(
  title: string,
  counts: Record<string, number>,
): string {
  const entries = groupCountsToSortedEntries(counts);
  const lines: string[] = [`### ${title}`, ""];

  if (entries.length === 0) {
    lines.push("No data.");
    lines.push("");
    return lines.join("\n");
  }

  lines.push("| Key | Count |");
  lines.push("|---|---:|");
  for (const entry of entries) {
    lines.push(`| ${entry.key} | ${formatCount(entry.count)} |`);
  }

  lines.push("");
  return lines.join("\n");
}

function formatHealthStatusTable(
  report: IngestionMetricsReport,
): string {
  const lines: string[] = ["### Source health", ""];
  lines.push("| Status | Count |");
  lines.push("|---|---:|");

  const entries = groupCountsToSortedEntries(report.sources.healthByStatus);
  if (entries.length === 0) {
    lines.push("| — | 0 |");
  } else {
    for (const entry of entries) {
      lines.push(`| ${entry.key} | ${formatCount(entry.count)} |`);
    }
  }

  lines.push("");
  lines.push(
    `- Never run: ${formatCount(report.sources.neverRun)}`,
  );
  lines.push(`- Fresh (enabled, within stale threshold): ${formatCount(report.sources.fresh)}`);
  lines.push(`- Stale: ${formatCount(report.sources.stale)}`);
  lines.push(`- Failing: ${formatCount(report.sources.failing)}`);
  lines.push(
    `- Recent success in window: ${formatCount(report.sources.withRecentSuccess)} sources`,
  );
  lines.push(
    `- Recent failure in window: ${formatCount(report.sources.withRecentFailure)} sources`,
  );
  lines.push("");
  return lines.join("\n");
}

function formatTopFailingSourcesSection(
  report: IngestionMetricsReport,
): string {
  const lines: string[] = ["## Top failing sources", ""];

  if (report.topFailingSources.length === 0) {
    lines.push("No failed ingestion runs in the recent window.");
    lines.push("");
    return lines.join("\n");
  }

  lines.push(
    "| Company | Provider | External ID | Failed runs | Last failure | Message |",
  );
  lines.push("|---|---|---|---:|---|---|");

  for (const source of report.topFailingSources) {
    const message = source.lastFailureMessage ?? "—";
    const lastFailure = source.lastFailureAt ?? "—";
    lines.push(
      `| ${source.companyName.replace(/\|/g, "\\|")} (\`${source.companySlug}\`) | ${source.provider} | ${source.externalId.replace(/\|/g, "\\|")} | ${formatCount(source.failedRunsInWindow)} | ${lastFailure} | ${message.replace(/\|/g, "\\|")} |`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function formatIngestionMetricsReportMarkdown(
  report: IngestionMetricsReport,
): string {
  const staleHours = (report.options.staleThresholdMs / (60 * 60 * 1000)).toFixed(1);
  const lines: string[] = [
    "# Ingestion Metrics Report",
    "",
    `Generated: ${report.generatedAt}`,
    `Recent window: ${report.options.recentWindowHours} hours (since ${report.ingestionRuns.recentWindow.since})`,
    `Stale threshold: ${staleHours} hours`,
    "",
    "## Executive summary",
    "",
    `- Companies: ${formatCount(report.summary.companies)} (${formatCount(report.summary.companiesWithEnabledSource)} with enabled sources, ${formatCount(report.summary.companiesWithOpenJob)} with open jobs)`,
    `- Company sources: ${formatCount(report.summary.companySources)} (${formatCount(report.summary.enabledSources)} enabled, ${formatCount(report.summary.disabledSources)} disabled)`,
    `- Open jobs: ${formatCount(report.summary.openJobs)} (${formatCount(report.summary.closedJobs)} closed, ${formatCount(report.jobs.reopened)} reopened)`,
    `- Raw job posts: ${formatCount(report.summary.rawJobPosts)}`,
    `- Ingestion runs: ${formatCount(report.summary.ingestionRuns)} (recent success rate: ${formatRate(report.ingestionRuns.recentWindow.successRate)})`,
    `- Connector errors: ${formatCount(report.summary.connectorErrors)} (${formatCount(report.connectorErrors.recentWindowTotal)} in recent window)`,
    `- Discovered sources: ${formatCount(report.summary.discoveredSources)} (conversion rate: ${formatRate(report.sourceDiscovery.candidates.conversionRate)})`,
    "",
    "## Companies & sources",
    "",
    `- Total companies: ${formatCount(report.companies.total)}`,
    `- Companies with ≥1 enabled source: ${formatCount(report.companies.withEnabledSource)}`,
    `- Companies with ≥1 open job: ${formatCount(report.companies.withOpenJob)}`,
    `- Total sources: ${formatCount(report.sources.total)}`,
    `- Enabled sources: ${formatCount(report.sources.enabled)}`,
    `- Disabled sources: ${formatCount(report.sources.disabled)}`,
    "",
    formatCountTable("Sources by provider", report.sources.byProvider),
    formatHealthStatusTable(report),
    "## Ingestion runs",
    "",
    `- Total runs: ${formatCount(report.ingestionRuns.total)}`,
    `- Recent runs in window: ${formatCount(report.ingestionRuns.recentWindow.total)}`,
    `- Recent success rate: ${formatRate(report.ingestionRuns.recentWindow.successRate)}`,
    `- Finished-run duration: ${formatDurationStats(report.ingestionRuns.durationMs)}`,
    `- Jobs fetched (all time): ${formatCount(report.ingestionRuns.jobCounters.totalFetched)}`,
    `- Jobs created (all time): ${formatCount(report.ingestionRuns.jobCounters.totalCreated)}`,
    `- Jobs updated (all time): ${formatCount(report.ingestionRuns.jobCounters.totalUpdated)}`,
    `- Jobs closed (all time): ${formatCount(report.ingestionRuns.jobCounters.totalClosed)}`,
    `- Jobs fetched (recent window): ${formatCount(report.ingestionRuns.jobCounters.recentWindow.fetched)}`,
    `- Jobs created (recent window): ${formatCount(report.ingestionRuns.jobCounters.recentWindow.created)}`,
    `- Jobs updated (recent window): ${formatCount(report.ingestionRuns.jobCounters.recentWindow.updated)}`,
    `- Jobs closed (recent window): ${formatCount(report.ingestionRuns.jobCounters.recentWindow.closed)}`,
    "",
    formatCountTable("Runs by status (all time)", report.ingestionRuns.byStatus),
    formatCountTable(
      "Runs by status (recent window)",
      report.ingestionRuns.recentWindow.byStatus,
    ),
    "## Connector errors",
    "",
    `- Total errors: ${formatCount(report.connectorErrors.total)}`,
    `- Recent window errors: ${formatCount(report.connectorErrors.recentWindowTotal)}`,
    `- Retryable: ${formatCount(report.connectorErrors.retryableCount)}`,
    `- Non-retryable: ${formatCount(report.connectorErrors.nonRetryableCount)}`,
    "",
    formatCountTable(
      "Errors by code",
      Object.fromEntries(
        report.connectorErrors.byCode.map((row) => [row.code, row.count]),
      ),
    ),
    formatCountTable(
      "Errors by provider",
      Object.fromEntries(
        report.connectorErrors.byProvider.map((row) => [row.provider, row.count]),
      ),
    ),
    "## Jobs & lifecycle",
    "",
    `- Total jobs: ${formatCount(report.jobs.total)}`,
    `- Open jobs: ${formatCount(report.jobs.open)}`,
    `- Closed jobs: ${formatCount(report.jobs.closed)}`,
    `- Reopened jobs: ${formatCount(report.jobs.reopened)}`,
    `- Jobs without company source: ${formatCount(report.jobs.withoutSource)}`,
    `- First seen range: ${report.jobs.firstSeenAt.min ?? "n/a"} → ${report.jobs.firstSeenAt.max ?? "n/a"}`,
    `- Last seen range: ${report.jobs.lastSeenAt.min ?? "n/a"} → ${report.jobs.lastSeenAt.max ?? "n/a"}`,
    "",
    formatCountTable("Jobs by provider", report.jobs.byProvider),
    formatCountTable(
      "Open jobs by missing-run count",
      report.jobs.missingRunCountDistribution,
    ),
    "## Raw job posts",
    "",
    `- Total raw posts: ${formatCount(report.rawJobPosts.total)}`,
    "",
    formatCountTable("Raw posts by provider", report.rawJobPosts.byProvider),
    "## Source discovery",
    "",
    `- Discovery candidates: ${formatCount(report.sourceDiscovery.candidates.total)}`,
    `- Converted candidates: ${formatCount(report.sourceDiscovery.candidates.converted)}`,
    `- Conversion rate: ${formatRate(report.sourceDiscovery.candidates.conversionRate)}`,
    `- Discovery runs: ${formatCount(report.sourceDiscovery.runs.total)}`,
    `- Discovery run duration: ${formatDurationStats(report.sourceDiscovery.runs.durationMs)}`,
    `- Companies considered: ${formatCount(report.sourceDiscovery.runs.counters.companiesConsidered)}`,
    `- Companies scanned: ${formatCount(report.sourceDiscovery.runs.counters.companiesScanned)}`,
    `- Candidates created: ${formatCount(report.sourceDiscovery.runs.counters.candidatesCreated)}`,
    `- Candidates updated: ${formatCount(report.sourceDiscovery.runs.counters.candidatesUpdated)}`,
    "",
    formatCountTable(
      "Discovery candidates by status",
      report.sourceDiscovery.candidates.byStatus,
    ),
    formatCountTable(
      "Discovery candidates by provider",
      report.sourceDiscovery.candidates.byProvider,
    ),
    formatCountTable(
      "Discovery runs by status",
      report.sourceDiscovery.runs.byStatus,
    ),
    formatTopFailingSourcesSection(report),
    "## Notes",
    "",
    "- Point-in-time snapshot from existing ingestion tables; no ingestion behavior changes.",
    "- Job provider breakdown uses `companySource.provider` via source ID grouping.",
    "- Success rates exclude in-flight runs and use terminal success/failed counts only.",
    "- Conversion rate uses converted / (pending + failed + converted + rejected).",
    "",
  ];

  return `${lines.join("\n").trim()}\n`;
}

export function formatIngestionMetricsReportJson(
  report: IngestionMetricsReport,
): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function buildIngestionMetricsOutputBasename(
  report: IngestionMetricsReport,
): string {
  const timestamp = report.generatedAt.replace(/[:.]/g, "-");
  return `ingestion-metrics-${timestamp}`;
}
