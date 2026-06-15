import { beforeEach, describe, expect, it, vi } from "vitest";
import { UnrecoverableError } from "bullmq";

vi.mock("@rolesignal/api/source-discovery-batch", () => ({
  SourceDiscoveryBatchError: class SourceDiscoveryBatchError extends Error {
    readonly code: string;

    constructor(code: string, message: string) {
      super(message);
      this.name = "SourceDiscoveryBatchError";
      this.code = code;
    }
  },
  sourceDiscoveryBatchService: {
    executeBatchRun: vi.fn(),
  },
}));

import {
  SourceDiscoveryBatchError,
  sourceDiscoveryBatchService,
} from "@rolesignal/api/source-discovery-batch";

import { processRunSourceDiscoveryBatchJob } from "../run-source-discovery-batch.processor.js";

describe("processRunSourceDiscoveryBatchJob", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryBatchService.executeBatchRun).mockReset();
  });

  it("executes the batch run for a valid payload", async () => {
    vi.mocked(sourceDiscoveryBatchService.executeBatchRun).mockResolvedValue({
      id: "run_1",
      status: "completed",
      scope: "all_with_careers_url",
      triggeredBy: "admin-batch",
      createdAt: "2026-06-14T12:00:00.000Z",
      updatedAt: "2026-06-14T12:00:00.000Z",
      startedAt: "2026-06-14T12:00:00.000Z",
      finishedAt: "2026-06-14T12:01:00.000Z",
      companiesConsidered: 1,
      companiesScanned: 1,
      companiesFailed: 0,
      companiesSkipped: 0,
      candidatesCreated: 1,
      candidatesUpdated: 0,
      candidatesSkipped: 0,
      errorMessage: null,
      failures: [],
      queueJobId: "job_1",
      companyIds: null,
    });

    await processRunSourceDiscoveryBatchJob({ runId: "run_1", triggeredBy: "admin-batch" });

    expect(sourceDiscoveryBatchService.executeBatchRun).toHaveBeenCalledWith("run_1");
  });

  it("throws UnrecoverableError when runId is missing", async () => {
    await expect(processRunSourceDiscoveryBatchJob({ runId: "  " })).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
    expect(sourceDiscoveryBatchService.executeBatchRun).not.toHaveBeenCalled();
  });

  it("maps SourceDiscoveryBatchError to UnrecoverableError", async () => {
    vi.mocked(sourceDiscoveryBatchService.executeBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchError("RUN_NOT_FOUND", "missing"),
    );

    await expect(
      processRunSourceDiscoveryBatchJob({ runId: "missing" }),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });
});
