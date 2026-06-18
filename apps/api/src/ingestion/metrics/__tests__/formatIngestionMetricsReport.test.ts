import { describe, expect, it } from "vitest";

import {
  buildIngestionMetricsOutputBasename,
  formatIngestionMetricsReportJson,
  formatIngestionMetricsReportMarkdown,
} from "../formatIngestionMetricsReport.js";
import {
  INGESTION_METRICS_REPORT_SCHEMA_VERSION,
  type IngestionMetricsReport,
} from "../ingestionMetricsTypes.js";
import { createEmptySourceHealthRollup } from "../aggregateIngestionMetrics.js";

function createEmptyIngestionMetricsReport(): IngestionMetricsReport {
  const generatedAt = "2026-06-18T12:00:00.000Z";

  return {
    schemaVersion: INGESTION_METRICS_REPORT_SCHEMA_VERSION,
    generatedAt,
    options: {
      recentWindowHours: 168,
      staleThresholdMs: 7_200_000,
      topFailingSourcesLimit: 10,
    },
    summary: {
      companies: 0,
      companiesWithEnabledSource: 0,
      companiesWithOpenJob: 0,
      companySources: 0,
      enabledSources: 0,
      disabledSources: 0,
      openJobs: 0,
      closedJobs: 0,
      rawJobPosts: 0,
      ingestionRuns: 0,
      connectorErrors: 0,
      discoveredSources: 0,
    },
    companies: {
      total: 0,
      withEnabledSource: 0,
      withOpenJob: 0,
    },
    sources: {
      total: 0,
      enabled: 0,
      disabled: 0,
      byProvider: {},
      healthByStatus: createEmptySourceHealthRollup(),
      neverRun: 0,
      fresh: 0,
      withRecentSuccess: 0,
      withRecentFailure: 0,
      stale: 0,
      failing: 0,
    },
    ingestionRuns: {
      total: 0,
      byStatus: {},
      recentWindow: {
        since: "2026-06-11T12:00:00.000Z",
        total: 0,
        byStatus: {},
        successRate: null,
      },
      durationMs: {
        min: null,
        avg: null,
        max: null,
        sampleCount: 0,
      },
      jobCounters: {
        totalFetched: 0,
        totalCreated: 0,
        totalUpdated: 0,
        totalClosed: 0,
        recentWindow: {
          fetched: 0,
          created: 0,
          updated: 0,
          closed: 0,
        },
      },
    },
    connectorErrors: {
      total: 0,
      recentWindowTotal: 0,
      byCode: [],
      byProvider: [],
      retryableCount: 0,
      nonRetryableCount: 0,
    },
    jobs: {
      total: 0,
      open: 0,
      closed: 0,
      reopened: 0,
      withoutSource: 0,
      byProvider: {},
      firstSeenAt: { min: null, max: null },
      lastSeenAt: { min: null, max: null },
      missingRunCountDistribution: {
        "0": 0,
        "1": 0,
        "2": 0,
        "3+": 0,
      },
    },
    rawJobPosts: {
      total: 0,
      byProvider: {},
    },
    sourceDiscovery: {
      candidates: {
        total: 0,
        byStatus: {},
        byProvider: {},
        converted: 0,
        conversionRate: null,
      },
      runs: {
        total: 0,
        byStatus: {},
        durationMs: {
          min: null,
          avg: null,
          max: null,
          sampleCount: 0,
        },
        counters: {
          companiesConsidered: 0,
          companiesScanned: 0,
          companiesFailed: 0,
          companiesSkipped: 0,
          candidatesCreated: 0,
          candidatesUpdated: 0,
          candidatesSkipped: 0,
        },
      },
    },
    topFailingSources: [],
  };
}

describe("formatIngestionMetricsReport", () => {
  it("formats an empty report without broken sections", () => {
    const report = createEmptyIngestionMetricsReport();
    const markdown = formatIngestionMetricsReportMarkdown(report);
    const json = formatIngestionMetricsReportJson(report);
    const parsed = JSON.parse(json) as IngestionMetricsReport;

    expect(markdown).toContain("# Ingestion Metrics Report");
    expect(markdown).toContain("## Executive summary");
    expect(markdown).toContain("## Companies & sources");
    expect(markdown).toContain("## Ingestion runs");
    expect(markdown).toContain("## Connector errors");
    expect(markdown).toContain("## Jobs & lifecycle");
    expect(markdown).toContain("## Source discovery");
    expect(markdown).toContain("No failed ingestion runs in the recent window.");
    expect(markdown).toContain("recent success rate: n/a");
    expect(markdown).toContain("conversion rate: n/a");

    expect(parsed.schemaVersion).toBe(INGESTION_METRICS_REPORT_SCHEMA_VERSION);
    expect(parsed.summary.companies).toBe(0);
    expect(parsed.ingestionRuns.recentWindow.successRate).toBeNull();
  });

  it("builds stable output basenames from report metadata", () => {
    const report = createEmptyIngestionMetricsReport();
    const basename = buildIngestionMetricsOutputBasename(report);

    expect(basename.startsWith("ingestion-metrics-")).toBe(true);
    expect(basename.includes(":")).toBe(false);
  });
});
