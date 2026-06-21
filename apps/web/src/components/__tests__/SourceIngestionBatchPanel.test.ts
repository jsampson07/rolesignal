import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SourceIngestionBatchPanel } from "../admin/SourceIngestionBatchPanel.js";
import type { IngestionSourceListItem } from "../../types/ingestion.js";

const source: IngestionSourceListItem = {
  id: "src_1",
  companyId: "company_1",
  company: { id: "company_1", name: "Orb", slug: "orb" },
  provider: "ashby",
  externalId: "orb",
  displayName: "Orb board",
  enabled: true,
  lastSuccessfulRunAt: null,
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:00:00.000Z",
  healthStatus: "never_run",
  healthLabel: "Never run",
  lastRunAt: null,
  lastRunStatus: null,
  lastFailureAt: null,
  lastFailureMessage: null,
  isStale: false,
  staleAfter: null,
};

const baseProps = {
  sources: [source],
  totalSourceCount: 1,
  healthFilter: "all" as const,
  healthFilterOptions: [{ value: "all" as const, label: "All statuses (1)" }],
  selectedSourceIds: [],
  selectedSourceCount: 0,
  rowResults: {},
  batchSummary: null,
  recentBatchIngestionFeedback: null,
  recentlyConvertedSourceIds: [],
  isLoading: false,
  isRefreshing: false,
  isEnqueueing: false,
  isPollingQueuedSources: false,
  pollingQueuedSourceCount: 0,
  pollTimedOut: false,
  errorMessage: null,
  enqueueRequestErrorMessage: null,
  onRefresh: () => {},
  onHealthFilterChange: () => {},
  onToggleSource: () => {},
  onSelectAllEnabled: () => {},
  onClearSelection: () => {},
  onEnqueueSelected: () => {},
};

describe("SourceIngestionBatchPanel", () => {
  it("renders a New badge for recently converted source IDs", () => {
    const html = renderToStaticMarkup(
      createElement(SourceIngestionBatchPanel, {
        ...baseProps,
        recentlyConvertedSourceIds: ["src_1"],
      }),
    );

    expect(html).toContain("admin-source-badge--new");
    expect(html).toContain("New");
  });

  it("renders auto-refresh status while queued sources are polling", () => {
    const html = renderToStaticMarkup(
      createElement(SourceIngestionBatchPanel, {
        ...baseProps,
        isPollingQueuedSources: true,
        pollingQueuedSourceCount: 2,
      }),
    );

    expect(html).toContain("Auto-refreshing 2 queued sources");
    expect(html).toContain("admin-status-banner--info");
  });

  it("renders a timeout warning when polling fails safe expires", () => {
    const html = renderToStaticMarkup(
      createElement(SourceIngestionBatchPanel, {
        ...baseProps,
        pollTimedOut: true,
      }),
    );

    expect(html).toContain("Still waiting for worker updates");
    expect(html).toContain("admin-status-banner--warning");
  });

  it("renders a bounded scroll container for the source table", () => {
    const html = renderToStaticMarkup(createElement(SourceIngestionBatchPanel, baseProps));

    expect(html).toContain("admin-table-wrap--scroll-y");
  });

  it("renders health filter options with counts and selected count hint", () => {
    const html = renderToStaticMarkup(
      createElement(SourceIngestionBatchPanel, {
        ...baseProps,
        selectedSourceCount: 1,
        selectedSourceIds: ["src_1"],
        healthFilterOptions: [
          { value: "all", label: "All statuses (2)" },
          { value: "never_run", label: "Never ingested (1)" },
        ],
        totalSourceCount: 2,
      }),
    );

    expect(html).toContain("Never ingested (1)");
    expect(html).toContain("Showing 1 of 2 sources");
    expect(html).toContain("1 selected");
  });

  it("keeps disabled source checkboxes disabled", () => {
    const html = renderToStaticMarkup(
      createElement(SourceIngestionBatchPanel, {
        ...baseProps,
        sources: [
          {
            ...source,
            id: "src_disabled",
            enabled: false,
            healthStatus: "disabled",
          },
        ],
      }),
    );

    expect(html).toContain('disabled=""');
  });
});
