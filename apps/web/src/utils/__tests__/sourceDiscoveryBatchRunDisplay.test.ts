import { describe, expect, it } from "vitest";

import type { SourceDiscoveryBatchRun } from "../../types/source-discovery-batch.js";
import {
  formatBatchDiscoveryRunSummary,
  shouldRefreshDiscoveriesAfterBatchRun,
} from "../sourceDiscoveryBatchRunDisplay.js";

function mockRun(overrides?: Partial<SourceDiscoveryBatchRun>): SourceDiscoveryBatchRun {
  return {
    id: "run_1",
    status: "completed",
    scope: "all_with_careers_url",
    companyIds: null,
    triggeredBy: "admin",
    createdAt: "2026-06-14T12:00:00.000Z",
    updatedAt: "2026-06-14T12:00:00.000Z",
    startedAt: "2026-06-14T12:00:00.000Z",
    finishedAt: "2026-06-14T12:01:00.000Z",
    companiesConsidered: 2,
    companiesScanned: 2,
    companiesFailed: 0,
    companiesSkipped: 0,
    candidatesCreated: 1,
    candidatesUpdated: 0,
    candidatesSkipped: 0,
    errorMessage: null,
    failures: [],
    queueJobId: "job_1",
    ...overrides,
  };
}

describe("formatBatchDiscoveryRunSummary", () => {
  it("includes all-scope label", () => {
    const summary = formatBatchDiscoveryRunSummary(mockRun());
    expect(summary).toContain("All eligible companies");
    expect(summary).toContain("Batch complete");
  });

  it("includes selected-scope label with count", () => {
    const summary = formatBatchDiscoveryRunSummary(
      mockRun({
        scope: "selected_companies",
        companyIds: ["company_a", "company_b"],
      }),
    );
    expect(summary).toContain("Selected companies (2)");
  });
});

describe("shouldRefreshDiscoveriesAfterBatchRun", () => {
  it("refreshes for all-scope runs when a company is selected", () => {
    expect(
      shouldRefreshDiscoveriesAfterBatchRun(mockRun(), "company_a"),
    ).toBe(true);
  });

  it("refreshes for selected-scope runs only when the selected company was included", () => {
    const run = mockRun({
      scope: "selected_companies",
      companyIds: ["company_a"],
    });

    expect(shouldRefreshDiscoveriesAfterBatchRun(run, "company_a")).toBe(true);
    expect(shouldRefreshDiscoveriesAfterBatchRun(run, "company_b")).toBe(false);
    expect(shouldRefreshDiscoveriesAfterBatchRun(run, null)).toBe(false);
  });
});
