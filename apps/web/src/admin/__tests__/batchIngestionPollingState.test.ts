import { describe, expect, it } from "vitest";

import {
  areAllBatchIngestionPollTargetsComplete,
  buildBatchIngestionPollTargets,
  computeBatchIngestionPollMaxDurationMs,
  hasBatchIngestionRunAdvanced,
  isBatchIngestionPollTargetComplete,
  mergePolledIngestionSources,
  BATCH_INGESTION_POLL_MAX_DURATION_MS,
  BATCH_INGESTION_POLL_MIN_DURATION_MS,
  BATCH_INGESTION_POLL_PER_SOURCE_MS,
} from "../batchIngestionPollingState.js";
import type { IngestionSourceListItem } from "../../types/ingestion.js";

function createSource(
  overrides: Partial<IngestionSourceListItem> & Pick<IngestionSourceListItem, "id">,
): IngestionSourceListItem {
  return {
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
  };
}

describe("computeBatchIngestionPollMaxDurationMs", () => {
  it("returns the minimum duration when no sources are queued", () => {
    expect(computeBatchIngestionPollMaxDurationMs(0)).toBe(BATCH_INGESTION_POLL_MIN_DURATION_MS);
  });

  it("scales with queued source count up to the maximum cap", () => {
    expect(computeBatchIngestionPollMaxDurationMs(1)).toBe(
      BATCH_INGESTION_POLL_MIN_DURATION_MS + BATCH_INGESTION_POLL_PER_SOURCE_MS,
    );
    expect(computeBatchIngestionPollMaxDurationMs(5)).toBe(
      BATCH_INGESTION_POLL_MIN_DURATION_MS + 5 * BATCH_INGESTION_POLL_PER_SOURCE_MS,
    );
    expect(computeBatchIngestionPollMaxDurationMs(20)).toBe(BATCH_INGESTION_POLL_MAX_DURATION_MS);
  });
});

describe("buildBatchIngestionPollTargets", () => {
  it("captures baseline run state for queued source IDs only", () => {
    const sources = [
      createSource({
        id: "src_1",
        lastRunAt: "2026-06-15T10:00:00.000Z",
        lastRunStatus: "success",
      }),
      createSource({
        id: "src_2",
        lastRunAt: null,
        lastRunStatus: null,
      }),
    ];

    expect(buildBatchIngestionPollTargets(sources, ["src_1", "src_2", "missing"])).toEqual([
      {
        sourceId: "src_1",
        baselineLastRunAt: "2026-06-15T10:00:00.000Z",
        baselineLastRunStatus: "success",
      },
      {
        sourceId: "src_2",
        baselineLastRunAt: null,
        baselineLastRunStatus: null,
      },
    ]);
  });
});

describe("isBatchIngestionPollTargetComplete", () => {
  const target = {
    sourceId: "src_1",
    baselineLastRunAt: "2026-06-15T10:00:00.000Z",
    baselineLastRunStatus: "success",
  };

  it("returns false when the latest run has not advanced", () => {
    expect(
      isBatchIngestionPollTargetComplete(
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T10:00:00.000Z",
          lastRunStatus: "success",
        }),
        target,
      ),
    ).toBe(false);
  });

  it("returns false when a new run is still in progress", () => {
    expect(
      isBatchIngestionPollTargetComplete(
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T11:00:00.000Z",
          lastRunStatus: "running",
        }),
        target,
      ),
    ).toBe(false);
  });

  it("returns true when a new run reaches a terminal status", () => {
    expect(
      isBatchIngestionPollTargetComplete(
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T11:00:00.000Z",
          lastRunStatus: "failed",
        }),
        target,
      ),
    ).toBe(true);
  });
});

describe("hasBatchIngestionRunAdvanced", () => {
  it("detects when lastRunAt changed from baseline", () => {
    const target = {
      sourceId: "src_1",
      baselineLastRunAt: null,
      baselineLastRunStatus: null,
    };

    expect(
      hasBatchIngestionRunAdvanced(
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T11:00:00.000Z",
          lastRunStatus: "running",
        }),
        target,
      ),
    ).toBe(true);
  });
});

describe("areAllBatchIngestionPollTargetsComplete", () => {
  it("returns true only when every target has a new terminal run", () => {
    const targets = buildBatchIngestionPollTargets(
      [
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T10:00:00.000Z",
          lastRunStatus: "success",
        }),
        createSource({
          id: "src_2",
          lastRunAt: null,
          lastRunStatus: null,
        }),
      ],
      ["src_1", "src_2"],
    );

    const incompleteSources = new Map([
      [
        "src_1",
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T11:00:00.000Z",
          lastRunStatus: "success",
        }),
      ],
      [
        "src_2",
        createSource({
          id: "src_2",
          lastRunAt: "2026-06-15T11:05:00.000Z",
          lastRunStatus: "running",
        }),
      ],
    ]);

    expect(areAllBatchIngestionPollTargetsComplete(targets, incompleteSources)).toBe(false);

    const completeSources = new Map([
      [
        "src_1",
        createSource({
          id: "src_1",
          lastRunAt: "2026-06-15T11:00:00.000Z",
          lastRunStatus: "success",
        }),
      ],
      [
        "src_2",
        createSource({
          id: "src_2",
          lastRunAt: "2026-06-15T11:05:00.000Z",
          lastRunStatus: "failed",
        }),
      ],
    ]);

    expect(areAllBatchIngestionPollTargetsComplete(targets, completeSources)).toBe(true);
  });
});

describe("mergePolledIngestionSources", () => {
  it("updates only polled source rows and leaves others unchanged", () => {
    const current = [
      createSource({ id: "src_1", displayName: "Before 1", lastRunStatus: "success" }),
      createSource({ id: "src_2", displayName: "Before 2", lastRunStatus: "success" }),
    ];
    const fetched = [
      createSource({ id: "src_1", displayName: "After 1", lastRunStatus: "running" }),
      createSource({ id: "src_2", displayName: "After 2", lastRunStatus: "failed" }),
    ];

    const merged = mergePolledIngestionSources(current, fetched, ["src_1"]);

    expect(merged[0]?.displayName).toBe("After 1");
    expect(merged[0]?.lastRunStatus).toBe("running");
    expect(merged[1]?.displayName).toBe("Before 2");
    expect(merged[1]?.lastRunStatus).toBe("success");
  });

  it("appends newly available polled sources that were not in the current list", () => {
    const current = [createSource({ id: "src_1", displayName: "Existing" })];
    const fetched = [
      createSource({ id: "src_1", displayName: "Existing updated" }),
      createSource({ id: "src_2", displayName: "Newly listed" }),
    ];

    const merged = mergePolledIngestionSources(current, fetched, ["src_2"]);

    expect(merged).toHaveLength(2);
    expect(merged[0]?.displayName).toBe("Existing");
    expect(merged[1]?.displayName).toBe("Newly listed");
  });
});
