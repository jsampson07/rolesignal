import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/ingestion.service.js", () => ({
  ingestionService: {
    ingestCompanySource: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../../services/ingestion.errors.js";
import { ingestionService } from "../../services/ingestion.service.js";
import type { IngestCompanySourceResult } from "../../services/ingestion.service.js";

const app = createApp();

const companySourceId = "src_abc";

function mockIngestResult(
  overrides?: Partial<IngestCompanySourceResult>,
): IngestCompanySourceResult {
  return {
    ingestionRunId: "run_1",
    status: "success",
    jobsFetched: 12,
    jobsCreated: 8,
    jobsUpdated: 4,
    jobsClosed: 0,
    ...overrides,
  };
}

describe("POST /ingestion/sources/:companySourceId/run", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.ingestCompanySource).mockReset();
  });

  it("returns 200 with ingestion run id and counts on success", async () => {
    const payload = mockIngestResult();
    vi.mocked(ingestionService.ingestCompanySource).mockResolvedValue(payload);

    const response = await request(app).post(
      `/ingestion/sources/${companySourceId}/run`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual(payload);
    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "manual" },
    );
  });

  it("returns 404 when the company source is not found", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      ),
    );

    const response = await request(app).post(
      `/ingestion/sources/${companySourceId}/run`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company source "${companySourceId}" was not found`,
    });
    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "manual" },
    );
  });

  it("returns 409 when the company source is disabled", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_DISABLED",
        `Company source "${companySourceId}" is disabled`,
      ),
    );

    const response = await request(app).post(
      `/ingestion/sources/${companySourceId}/run`,
    );

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: `Company source "${companySourceId}" is disabled`,
    });
    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "manual" },
    );
  });

  it("returns 500 with ingestionRunId when ingestion fails after a run was created", async () => {
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new IngestionFailedError("run_1", "Board not found"),
    );

    const response = await request(app).post(
      `/ingestion/sources/${companySourceId}/run`,
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: "Board not found",
      ingestionRunId: "run_1",
    });
    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "manual" },
    );
  });

  it("returns 500 with a generic error when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(ingestionService.ingestCompanySource).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await request(app).post(
      `/ingestion/sources/${companySourceId}/run`,
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    expect(ingestionService.ingestCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "manual" },
    );
    errorSpy.mockRestore();
  });
});
