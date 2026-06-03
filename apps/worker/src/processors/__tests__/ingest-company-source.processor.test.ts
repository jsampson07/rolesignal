import { beforeEach, describe, expect, it, vi } from "vitest";
import { UnrecoverableError } from "bullmq";

vi.mock("@rolesignal/api/ingestion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rolesignal/api/ingestion")>();
  return {
    ...actual,
    ingestionService: {
      ingestCompanySource: vi.fn(),
    },
  };
});

import {
  IngestionFailedError,
  IngestionServiceError,
  ingestionService,
} from "@rolesignal/api/ingestion";

import { processIngestCompanySourceJob } from "../ingest-company-source.processor.js";

describe("processIngestCompanySourceJob", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.ingestCompanySource).mockReset();
  });

  it("calls ingestionService with companySourceId and default triggeredBy", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockResolvedValue({
      ingestionRunId: "run_1",
      status: "success",
      jobsFetched: 1,
      jobsCreated: 1,
      jobsUpdated: 0,
      jobsClosed: 0,
    });

    await processIngestCompanySourceJob({ companySourceId: "src_abc" });

    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith("src_abc", {
      triggeredBy: "worker",
    });
  });

  it("passes triggeredBy from job payload when provided", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockResolvedValue({
      ingestionRunId: "run_1",
      status: "success",
      jobsFetched: 0,
      jobsCreated: 0,
      jobsUpdated: 0,
      jobsClosed: 0,
    });

    await processIngestCompanySourceJob({
      companySourceId: "src_abc",
      triggeredBy: "dev-enqueue",
    });

    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith("src_abc", {
      triggeredBy: "dev-enqueue",
    });
  });

  it("throws UnrecoverableError when companySourceId is missing", async () => {
    await expect(
      processIngestCompanySourceJob({ companySourceId: "" }),
    ).rejects.toBeInstanceOf(UnrecoverableError);

    expect(ingestionService.ingestCompanySource).not.toHaveBeenCalled();
  });

  it("maps IngestionServiceError to UnrecoverableError", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        'Company source "src_missing" was not found',
      ),
    );

    await expect(
      processIngestCompanySourceJob({ companySourceId: "src_missing" }),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it("maps IngestionFailedError to UnrecoverableError", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new IngestionFailedError("run_failed", "Connector fetch failed"),
    );

    await expect(
      processIngestCompanySourceJob({ companySourceId: "src_abc" }),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });
});
