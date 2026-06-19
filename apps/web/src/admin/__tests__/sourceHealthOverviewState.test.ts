import { describe, expect, it } from "vitest";

import {
  buildVisibleSourceHealthRows,
  compareSourceHealthRows,
  filterSourceHealthRows,
  formatAttentionReasonLabel,
} from "../sourceHealthOverviewState.js";
import { DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS } from "../../types/source-health-overview.js";
import type { SourceHealthOverviewRow } from "../../types/source-health-overview.js";

function row(
  overrides: Partial<SourceHealthOverviewRow> & Pick<SourceHealthOverviewRow, "id">,
): SourceHealthOverviewRow {
  return {
    companyId: "company_1",
    companyName: "Acme",
    companySlug: "acme",
    provider: "ashby",
    externalId: "acme",
    displayName: null,
    enabled: true,
    healthStatus: "healthy",
    healthLabel: "Healthy",
    lastSuccessfulRunAt: null,
    lastRunAt: null,
    lastRunStatus: null,
    lastFailureAt: null,
    lastFailureMessage: null,
    isStale: false,
    staleAfter: null,
    openJobCount: 0,
    recentSuccessfulRuns: 0,
    recentFailedRuns: 0,
    recentConnectorErrors: 0,
    needsAttention: false,
    attentionReasons: [],
    attentionSeverity: null,
    ...overrides,
  };
}

describe("sourceHealthOverviewState", () => {
  it("formats attention reason labels", () => {
    expect(formatAttentionReasonLabel("recent_connector_errors")).toBe("Connector errors");
  });

  it("filters to needs-attention sources only when requested", () => {
    const sources = [
      row({ id: "healthy", needsAttention: false }),
      row({ id: "stale", healthStatus: "stale", needsAttention: true, attentionSeverity: "warning", attentionReasons: ["stale"] }),
    ];

    expect(
      filterSourceHealthRows(sources, {
        ...DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS,
        needsAttentionOnly: true,
      }).map((source) => source.id),
    ).toEqual(["stale"]);
  });

  it("sorts attention sources ahead of healthy sources and prefers critical severity", () => {
    const sources = [
      row({ id: "healthy", companyName: "Zeta" }),
      row({
        id: "stale",
        companyName: "Beta",
        healthStatus: "stale",
        needsAttention: true,
        attentionSeverity: "warning",
        attentionReasons: ["stale"],
      }),
      row({
        id: "failing",
        companyName: "Alpha",
        healthStatus: "failing",
        needsAttention: true,
        attentionSeverity: "critical",
        attentionReasons: ["failing"],
      }),
    ];

    expect(buildVisibleSourceHealthRows(sources, DEFAULT_SOURCE_HEALTH_OVERVIEW_FILTERS).map((source) => source.id)).toEqual([
      "failing",
      "stale",
      "healthy",
    ]);
    expect(compareSourceHealthRows(sources[2]!, sources[1]!)).toBeLessThan(0);
  });
});
