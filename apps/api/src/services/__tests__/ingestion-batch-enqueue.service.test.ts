import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    findCompanySourcesByIds: vi.fn(),
  },
}));

vi.mock("../ingestion-enqueue.service.js", () => ({
  ingestionEnqueueService: {
    enqueueCompanySourceIngestion: vi.fn(),
  },
  IngestionEnqueueUnavailableError: class IngestionEnqueueUnavailableError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "IngestionEnqueueUnavailableError";
    }
  },
}));

import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { IngestionServiceError } from "../ingestion.errors.js";
import {
  IngestionEnqueueUnavailableError,
  ingestionEnqueueService,
} from "../ingestion-enqueue.service.js";
import {
  ingestionBatchEnqueueService,
  parseBatchIngestionCompanySourceIds,
} from "../ingestion-batch-enqueue.service.js";

const sourceId = "src_1";
const disabledSourceId = "src_disabled";
const missingSourceId = "src_missing";

const enabledSource = {
  id: sourceId,
  companyId: "company_1",
  company: { id: "company_1", name: "Orb", slug: "orb" },
  provider: "ashby",
  externalId: "orb",
  displayName: "Orb Ashby board",
  enabled: true,
  lastSuccessfulRunAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const disabledSource = {
  ...enabledSource,
  id: disabledSourceId,
  enabled: false,
};

describe("parseBatchIngestionCompanySourceIds", () => {
  it("returns invalid for empty or malformed arrays", () => {
    expect(parseBatchIngestionCompanySourceIds(undefined)).toBe("invalid");
    expect(parseBatchIngestionCompanySourceIds([])).toBe("invalid");
    expect(parseBatchIngestionCompanySourceIds(["", "src_1"])).toBe("invalid");
  });

  it("dedupes duplicate ids", () => {
    expect(parseBatchIngestionCompanySourceIds(["src_1", "src_1", "src_2"])).toEqual([
      "src_1",
      "src_2",
    ]);
  });

  it("returns too_many when deduped count exceeds the limit", () => {
    const ids = Array.from({ length: 101 }, (_, index) => `src_${index}`);
    expect(parseBatchIngestionCompanySourceIds(ids)).toBe("too_many");
  });
});

describe("ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion", () => {
  beforeEach(() => {
    vi.mocked(companySourceRepository.findCompanySourcesByIds).mockReset();
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockReset();
  });

  it("queues enabled sources and returns partial failures for others", async () => {
    vi.mocked(companySourceRepository.findCompanySourcesByIds).mockResolvedValue([
      enabledSource,
      disabledSource,
    ] as never);
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockResolvedValue({
      status: "queued",
      queueName: "ingestion",
      jobName: "ingest-company-source",
      jobId: "job_1",
      companySourceId: sourceId,
      triggeredBy: "admin-ui",
    });

    const result = await ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion(
      [sourceId, disabledSourceId, missingSourceId, sourceId],
      { triggeredBy: "admin-ui" },
    );

    expect(result).not.toBe("invalid");
    expect(result).not.toBe("too_many");
    if (result === "invalid" || result === "too_many") {
      throw new Error("expected parsed batch result");
    }

    expect(result.summary).toEqual({ total: 3, queued: 1, failed: 2 });
    expect(result.results[0]).toMatchObject({
      companySourceId: sourceId,
      status: "queued",
      jobId: "job_1",
      ingestionRunId: null,
      companyName: "Orb",
    });
    expect(result.results[1]).toMatchObject({
      companySourceId: disabledSourceId,
      status: "failed",
      code: "COMPANY_SOURCE_DISABLED",
      ingestionRunId: null,
    });
    expect(result.results[2]).toMatchObject({
      companySourceId: missingSourceId,
      status: "failed",
      code: "COMPANY_SOURCE_NOT_FOUND",
      ingestionRunId: null,
    });
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).toHaveBeenCalledTimes(1);
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).toHaveBeenCalledWith(
      sourceId,
      { triggeredBy: "admin-ui" },
    );
  });

  it("returns row failures when the queue is unavailable", async () => {
    vi.mocked(companySourceRepository.findCompanySourcesByIds).mockResolvedValue([
      enabledSource,
    ] as never);
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new IngestionEnqueueUnavailableError("Ingestion queue is unavailable"),
    );

    const result = await ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion([
      sourceId,
    ]);

    expect(result).toMatchObject({
      summary: { total: 1, queued: 0, failed: 1 },
      results: [
        {
          companySourceId: sourceId,
          status: "failed",
          code: "QUEUE_UNAVAILABLE",
          ingestionRunId: null,
        },
      ],
    });
  });

  it("maps IngestionServiceError codes to failed rows", async () => {
    vi.mocked(companySourceRepository.findCompanySourcesByIds).mockResolvedValue([
      enabledSource,
    ] as never);
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new IngestionServiceError("COMPANY_SOURCE_DISABLED", "disabled"),
    );

    const result = await ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion([
      sourceId,
    ]);

    expect(result).toMatchObject({
      results: [{ status: "failed", code: "COMPANY_SOURCE_DISABLED" }],
    });
  });
});
