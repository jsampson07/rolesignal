import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SourceHealthOverviewPanel } from "../admin/SourceHealthOverviewPanel.js";
import { DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS } from "../../types/source-health-overview.js";
import type { SourceHealthOverview } from "../../types/source-health-overview.js";

const overview: SourceHealthOverview = {
  generatedAt: "2026-06-18T12:00:00.000Z",
  options: {
    recentWindowHours: 168,
    staleThresholdMs: 7_200_000,
    recentWindowSince: "2026-06-11T12:00:00.000Z",
  },
  summary: {
    totalSources: 2,
    enabledSources: 2,
    disabledSources: 0,
    healthByStatus: {
      healthy: 1,
      stale: 1,
      disabled: 0,
      never_run: 0,
      running: 0,
      failing: 0,
    },
    needsAttentionCount: 1,
    recentIngestionSuccessRate: 1,
    recentConnectorErrors: 0,
    totalOpenJobs: 49,
  },
  providers: [
    {
      provider: "ashby",
      sourceCount: 2,
      healthByStatus: {
        healthy: 1,
        stale: 1,
        disabled: 0,
        never_run: 0,
        running: 0,
        failing: 0,
      },
      needsAttentionCount: 1,
      openJobCount: 49,
      recentConnectorErrors: 0,
    },
  ],
  sources: [
    {
      id: "src_healthy",
      companyId: "company_1",
      companyName: "Orb",
      companySlug: "orb",
      provider: "ashby",
      externalId: "orb",
      displayName: "Orb board",
      enabled: true,
      healthStatus: "healthy",
      healthLabel: "Healthy",
      lastSuccessfulRunAt: "2026-06-18T11:00:00.000Z",
      lastRunAt: "2026-06-18T11:00:00.000Z",
      lastRunStatus: "success",
      lastFailureAt: null,
      lastFailureMessage: null,
      isStale: false,
      staleAfter: "2026-06-18T13:00:00.000Z",
      openJobCount: 42,
      recentSuccessfulRuns: 2,
      recentFailedRuns: 0,
      recentConnectorErrors: 0,
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    },
    {
      id: "src_stale",
      companyId: "company_2",
      companyName: "Acme",
      companySlug: "acme",
      provider: "ashby",
      externalId: "acme",
      displayName: null,
      enabled: true,
      healthStatus: "stale",
      healthLabel: "Stale data",
      lastSuccessfulRunAt: "2026-06-18T00:00:00.000Z",
      lastRunAt: "2026-06-18T00:00:00.000Z",
      lastRunStatus: "success",
      lastFailureAt: null,
      lastFailureMessage: null,
      isStale: true,
      staleAfter: "2026-06-18T02:00:00.000Z",
      openJobCount: 7,
      recentSuccessfulRuns: 1,
      recentFailedRuns: 0,
      recentConnectorErrors: 0,
      needsAttention: true,
      attentionReasons: ["stale"],
      attentionSeverity: "warning",
    },
  ],
};

const baseProps = {
  overview,
  filters: DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS,
  isLoading: false,
  isRefreshing: false,
  errorMessage: null,
  onRefresh: () => {},
  onFiltersChange: () => {},
  onInvestigateSource: () => {},
};

describe("SourceHealthOverviewPanel", () => {
  it("renders summary stats, provider rollup, and source rows", () => {
    const html = renderToStaticMarkup(createElement(SourceHealthOverviewPanel, baseProps));

    expect(html).toContain("Source health overview");
    expect(html).toContain("1 need attention");
    expect(html).toContain("Orb");
    expect(html).toContain("Stale data");
    expect(html).toContain("Investigate");
  });

  it("shows the needs-attention filter state when enabled", () => {
    const html = renderToStaticMarkup(
      createElement(SourceHealthOverviewPanel, {
        ...baseProps,
        filters: {
          ...DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS,
          needsAttentionOnly: true,
        },
      }),
    );

    expect(html).toContain("(filter on)");
    expect(html).not.toContain("Orb board");
    expect(html).toContain("Acme");
  });

  it("renders loading and error states", () => {
    expect(
      renderToStaticMarkup(
        createElement(SourceHealthOverviewPanel, {
          ...baseProps,
          overview: null,
          isLoading: true,
        }),
      ),
    ).toContain("Loading source health overview");

    expect(
      renderToStaticMarkup(
        createElement(SourceHealthOverviewPanel, {
          ...baseProps,
          overview: null,
          errorMessage: "Failed to load overview",
        }),
      ),
    ).toContain("Failed to load overview");
  });

  it("renders a bounded scroll container for the main source table", () => {
    const html = renderToStaticMarkup(createElement(SourceHealthOverviewPanel, baseProps));

    expect(html).toContain("admin-table-wrap--scroll-y");
  });
});
