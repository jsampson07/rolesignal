import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/ingestion.service.js", () => ({
  ingestionService: {
    ingestCompanySource: vi.fn(),
    getIngestionRunById: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../../services/ingestion.errors.js";
import { ingestionService } from "../../services/ingestion.service.js";
import type {
  IngestCompanySourceResult,
  IngestionRunStatusResponse,
} from "../../services/ingestion.service.js";

const app = createApp();

const companySourceId = "src_abc";
const ingestionRunId = "run_1";
const now = new Date("2026-06-02T12:00:00.000Z");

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

function mockIngestionRunStatus(
  overrides?: Partial<IngestionRunStatusResponse>,
): IngestionRunStatusResponse {
  return {
    id: ingestionRunId,
    status: "success",
    triggeredBy: "manual",
    startedAt: now,
    finishedAt: now,
    jobsFetched: 12,
    jobsCreated: 8,
    jobsUpdated: 4,
    jobsClosed: 0,
    errorMessage: null,
    companySource: {
      id: companySourceId,
      provider: "greenhouse",
      externalId: "stripe",
      displayName: "Stripe Greenhouse board",
      company: {
        id: "company_stripe",
        name: "Stripe",
        slug: "stripe",
      },
    },
    connectorErrors: [],
    ...overrides,
  };
}

describe("GET /ingestion/runs/:ingestionRunId", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.getIngestionRunById).mockReset();
  });

  it("returns 200 with ingestion run status on success", async () => {
    const payload = mockIngestionRunStatus();
    vi.mocked(ingestionService.getIngestionRunById).mockResolvedValue(payload);

    const response = await request(app).get(`/ingestion/runs/${ingestionRunId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(ingestionService.getIngestionRunById).toHaveBeenCalledWith(ingestionRunId);
  });

  it("returns 404 when the ingestion run is not found", async () => {
    vi.mocked(ingestionService.getIngestionRunById).mockRejectedValue(
      new IngestionServiceError(
        "INGESTION_RUN_NOT_FOUND",
        `Ingestion run "${ingestionRunId}" was not found`,
      ),
    );

    const response = await request(app).get(`/ingestion/runs/${ingestionRunId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Ingestion run "${ingestionRunId}" was not found`,
    });
    expect(ingestionService.getIngestionRunById).toHaveBeenCalledWith(ingestionRunId);
  });

  it("returns 500 with a generic error when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(ingestionService.getIngestionRunById).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await request(app).get(`/ingestion/runs/${ingestionRunId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    expect(ingestionService.getIngestionRunById).toHaveBeenCalledWith(ingestionRunId);
    errorSpy.mockRestore();
  });

  it("returns connector errors for a failed ingestion run", async () => {
    const payload = mockIngestionRunStatus({
      status: "failed",
      errorMessage: "Board not found",
      connectorErrors: [
        {
          id: "err_1",
          code: "HTTP_404",
          message: "Board not found",
          retryable: false,
          rawContext: { cause: "not found" },
          createdAt: now,
        },
      ],
    });
    vi.mocked(ingestionService.getIngestionRunById).mockResolvedValue(payload);

    const response = await request(app).get(`/ingestion/runs/${ingestionRunId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(response.body.connectorErrors).toHaveLength(1);
    expect(response.body.connectorErrors[0]).toMatchObject({
      code: "HTTP_404",
      message: "Board not found",
      retryable: false,
    });
    expect(ingestionService.getIngestionRunById).toHaveBeenCalledWith(ingestionRunId);
  });
});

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
