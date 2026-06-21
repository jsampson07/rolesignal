import { describe, expect, it } from "vitest";

import {
  buildBatchIngestionHealthFilterOptions,
  buildRecentBatchIngestionFeedback,
  filterBatchIngestionSourcesByHealth,
  listSelectableEnabledBatchIngestionSourceIds,
  reconcileBatchIngestionSelection,
} from "../batchIngestionAdminState.js";
import type { BatchIngestionRowResult, IngestionSourceListItem } from "../../types/ingestion.js";

const source = (
  overrides?: Partial<IngestionSourceListItem>,
): IngestionSourceListItem => ({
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
  ...overrides,
});

describe("buildRecentBatchIngestionFeedback", () => {
  it("maps queued and failed rows into recent batch ingestion receipts", () => {
    const results: BatchIngestionRowResult[] = [
      {
        companySourceId: "src_1",
        status: "queued",
        companyId: "company_1",
        companyName: "Orb",
        provider: "ashby",
        externalId: "orb",
        displayName: "Orb Ashby board",
        jobId: "job_1",
        queueName: "ingestion",
        jobName: "ingest-company-source",
        triggeredBy: "admin-ui",
        ingestionRunId: null,
      },
      {
        companySourceId: "src_2",
        status: "failed",
        code: "COMPANY_SOURCE_DISABLED",
        error: "disabled",
        companyId: "company_2",
        companyName: "Glass Health",
        provider: "lever",
        externalId: "glasshealth",
        displayName: null,
        ingestionRunId: null,
      },
    ];

    const feedback = buildRecentBatchIngestionFeedback(results);

    expect(feedback.queued).toEqual([
      {
        companySourceId: "src_1",
        companyId: "company_1",
        companyName: "Orb",
        provider: "ashby",
        externalId: "orb",
        displayName: "Orb Ashby board",
        jobId: "job_1",
      },
    ]);
    expect(feedback.failed).toEqual([
      {
        companySourceId: "src_2",
        companyName: "Glass Health",
        provider: "lever",
        externalId: "glasshealth",
        displayName: null,
        error: "disabled",
      },
    ]);
  });
});

describe("batch ingestion health filters", () => {
  const sources = [
    source({ id: "src_healthy", healthStatus: "healthy" }),
    source({ id: "src_stale", healthStatus: "stale" }),
    source({ id: "src_disabled", healthStatus: "disabled", enabled: false }),
  ];

  it("filters sources by health status", () => {
    expect(filterBatchIngestionSourcesByHealth(sources, "all")).toHaveLength(3);
    expect(filterBatchIngestionSourcesByHealth(sources, "stale").map((item) => item.id)).toEqual([
      "src_stale",
    ]);
  });

  it("builds filter options with counts", () => {
    const options = buildBatchIngestionHealthFilterOptions(sources);

    expect(options).toEqual([
      { value: "all", label: "All statuses (3)" },
      { value: "healthy", label: "Healthy (1)" },
      { value: "stale", label: "Stale (1)" },
      { value: "failing", label: "Failing (0)" },
      { value: "never_run", label: "Never ingested (0)" },
      { value: "running", label: "Running (0)" },
      { value: "disabled", label: "Disabled (1)" },
    ]);
  });

  it("reconciles selection to visible sources only", () => {
    const visible = filterBatchIngestionSourcesByHealth(sources, "healthy");

    expect(reconcileBatchIngestionSelection(["src_healthy", "src_stale"], visible)).toEqual([
      "src_healthy",
    ]);
  });

  it("selects only enabled sources from the visible filtered list", () => {
    const visible = filterBatchIngestionSourcesByHealth(sources, "all");

    expect(listSelectableEnabledBatchIngestionSourceIds(visible)).toEqual([
      "src_healthy",
      "src_stale",
    ]);
  });
});
