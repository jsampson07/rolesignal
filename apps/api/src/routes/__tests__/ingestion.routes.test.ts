import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/ingestion.service.js", () => ({
  ingestionService: {
    ingestCompanySource: vi.fn(),
    getIngestionRunById: vi.fn(),
    listIngestionRunsForCompanySource: vi.fn(),
  },
}));

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../services/ingestion-enqueue.service.js", () => ({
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

vi.mock("../../services/ingestion-batch-enqueue.service.js", () => ({
  ingestionBatchEnqueueService: {
    batchEnqueueCompanySourceIngestion: vi.fn(),
  },
}));

vi.mock("../../services/company-source-management.service.js", () => ({
  companySourceManagementService: {
    listAllCompanySourcesForIngestion: vi.fn(),
  },
}));

vi.mock("../../services/source-health-overview.service.js", async () => {
  const actual = await vi.importActual<
    typeof import("../../services/source-health-overview.service.js")
  >("../../services/source-health-overview.service.js");

  return {
    ...actual,
    sourceHealthOverviewService: {
      getSourceHealthOverview: vi.fn(),
    },
  };
});

import { createApp } from "../../app.js";
import {
  adminRequest,
  authCookie,
  nonAdminUserId,
  useAdminRouteTestEnv,
} from "./admin-auth.helpers.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../../services/ingestion.errors.js";
import {
  IngestionEnqueueUnavailableError,
  ingestionEnqueueService,
} from "../../services/ingestion-enqueue.service.js";
import type { EnqueueIngestionResult } from "../../services/ingestion-enqueue.service.js";
import { ingestionBatchEnqueueService } from "../../services/ingestion-batch-enqueue.service.js";
import { companySourceManagementService } from "../../services/company-source-management.service.js";
import {
  sourceHealthOverviewService,
} from "../../services/source-health-overview.service.js";
import { createEmptySourceHealthRollup } from "../../ingestion/metrics/aggregateIngestionMetrics.js";
import { ingestionService } from "../../services/ingestion.service.js";
import type {
  IngestCompanySourceResult,
  IngestionRunListItem,
  IngestionRunStatusResponse,
  ListIngestionRunsForCompanySourceResult,
} from "../../services/ingestion.service.js";

const app = createApp();

useAdminRouteTestEnv();

const companySourceId = "src_abc";
const ingestionRunId = "run_1";
const now = new Date("2026-06-02T12:00:00.000Z");

function mockEnqueueResult(
  overrides?: Partial<EnqueueIngestionResult>,
): EnqueueIngestionResult {
  return {
    status: "queued",
    queueName: "ingestion",
    jobName: "ingest-company-source",
    jobId: "job_1",
    companySourceId,
    triggeredBy: "api-enqueue",
    ...overrides,
  };
}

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

function mockIngestionRunListItem(
  overrides?: Partial<IngestionRunListItem>,
): IngestionRunListItem {
  return {
    id: ingestionRunId,
    status: "success",
    triggeredBy: "api-enqueue",
    startedAt: now,
    finishedAt: now,
    jobsFetched: 12,
    jobsCreated: 8,
    jobsUpdated: 4,
    jobsClosed: 0,
    errorMessage: null,
    connectorErrors: [],
    ...overrides,
  };
}

function mockIngestionRunListResult(
  overrides?: Partial<ListIngestionRunsForCompanySourceResult>,
): ListIngestionRunsForCompanySourceResult {
  return {
    companySourceId,
    runs: [mockIngestionRunListItem()],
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

describe("GET /ingestion/sources/:companySourceId/runs", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockReset();
  });

  it("returns 200 with recent ingestion runs on success", async () => {
    const payload = mockIngestionRunListResult();
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(ingestionService.listIngestionRunsForCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { limit: undefined },
    );
  });

  it("returns 200 with an empty runs array when there is no history", async () => {
    const payload = mockIngestionRunListResult({ runs: [] });
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ companySourceId, runs: [] });
  });

  it("passes a limit query parameter to the service", async () => {
    const payload = mockIngestionRunListResult({ runs: [] });
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .get(`/ingestion/sources/${companySourceId}/runs`)
      .query({ limit: "5" });

    expect(response.status).toBe(200);
    expect(ingestionService.listIngestionRunsForCompanySource).toHaveBeenCalledWith(
      companySourceId,
      { limit: "5" },
    );
  });

  it("returns 404 when the company source is not found", async () => {
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      ),
    );

    const response = await adminRequest(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company source "${companySourceId}" was not found`,
    });
  });

  it("returns 500 with a generic error when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await adminRequest(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});

describe("GET /ingestion/runs/:ingestionRunId", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.getIngestionRunById).mockReset();
  });

  it("returns 200 with ingestion run status on success", async () => {
    const payload = mockIngestionRunStatus();
    vi.mocked(ingestionService.getIngestionRunById).mockResolvedValue(payload);

    const response = await adminRequest(app).get(`/ingestion/runs/${ingestionRunId}`);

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

    const response = await adminRequest(app).get(`/ingestion/runs/${ingestionRunId}`);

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

    const response = await adminRequest(app).get(`/ingestion/runs/${ingestionRunId}`);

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

    const response = await adminRequest(app).get(`/ingestion/runs/${ingestionRunId}`);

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

    const response = await adminRequest(app).post(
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

    const response = await adminRequest(app).post(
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

    const response = await adminRequest(app).post(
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

    const response = await adminRequest(app).post(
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

    const response = await adminRequest(app).post(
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

describe("POST /ingestion/sources/:companySourceId/enqueue", () => {
  beforeEach(() => {
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockReset();
  });

  it("returns 202 with queue metadata on success", async () => {
    const payload = mockEnqueueResult();
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app).post(
      `/ingestion/sources/${companySourceId}/enqueue`,
    );

    expect(response.status).toBe(202);
    expect(response.body).toEqual(payload);
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).toHaveBeenCalledWith(
      companySourceId,
      undefined,
    );
  });

  it("passes a valid triggeredBy body override to the enqueue service", async () => {
    const payload = mockEnqueueResult({ triggeredBy: "custom-trigger" });
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post(`/ingestion/sources/${companySourceId}/enqueue`)
      .send({ triggeredBy: "custom-trigger" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(payload);
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).toHaveBeenCalledWith(
      companySourceId,
      { triggeredBy: "custom-trigger" },
    );
  });

  it("ignores invalid triggeredBy body values and uses the default", async () => {
    const payload = mockEnqueueResult();
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post(`/ingestion/sources/${companySourceId}/enqueue`)
      .send({ triggeredBy: 42 });

    expect(response.status).toBe(202);
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).toHaveBeenCalledWith(
      companySourceId,
      undefined,
    );
  });

  it("returns 404 when the company source is not found", async () => {
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      ),
    );

    const response = await adminRequest(app).post(
      `/ingestion/sources/${companySourceId}/enqueue`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company source "${companySourceId}" was not found`,
    });
  });

  it("returns 409 when the company source is disabled", async () => {
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new IngestionServiceError(
        "COMPANY_SOURCE_DISABLED",
        `Company source "${companySourceId}" is disabled`,
      ),
    );

    const response = await adminRequest(app).post(
      `/ingestion/sources/${companySourceId}/enqueue`,
    );

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: `Company source "${companySourceId}" is disabled`,
    });
  });

  it("returns 503 when the ingestion queue is unavailable", async () => {
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new IngestionEnqueueUnavailableError("Ingestion queue is unavailable"),
    );

    const response = await adminRequest(app).post(
      `/ingestion/sources/${companySourceId}/enqueue`,
    );

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: "Ingestion queue is unavailable",
    });
  });

  it("returns 500 with a generic error when the enqueue service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await adminRequest(app).post(
      `/ingestion/sources/${companySourceId}/enqueue`,
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});

describe("GET /ingestion/source-health", () => {
  beforeEach(() => {
    vi.mocked(sourceHealthOverviewService.getSourceHealthOverview).mockReset();
  });

  it("returns 200 with the source health overview", async () => {
    const payload = {
      generatedAt: now.toISOString(),
      options: {
        recentWindowHours: 168,
        staleThresholdMs: 7_200_000,
        recentWindowSince: "2026-06-11T12:00:00.000Z",
      },
      summary: {
        totalSources: 1,
        enabledSources: 1,
        disabledSources: 0,
        healthByStatus: {
          ...createEmptySourceHealthRollup(),
          healthy: 1,
        },
        needsAttentionCount: 0,
        recentIngestionSuccessRate: 1,
        recentConnectorErrors: 0,
        totalOpenJobs: 10,
      },
      providers: [],
      sources: [],
    };
    vi.mocked(sourceHealthOverviewService.getSourceHealthOverview).mockResolvedValue(payload);

    const response = await adminRequest(app).get("/ingestion/source-health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(payload);
    expect(sourceHealthOverviewService.getSourceHealthOverview).toHaveBeenCalledWith({
      recentWindowHours: 168,
    });
  });

  it("passes a custom recentHours query parameter", async () => {
    vi.mocked(sourceHealthOverviewService.getSourceHealthOverview).mockResolvedValue({
      generatedAt: now.toISOString(),
      options: {
        recentWindowHours: 24,
        staleThresholdMs: 7_200_000,
        recentWindowSince: now.toISOString(),
      },
      summary: {
        totalSources: 0,
        enabledSources: 0,
        disabledSources: 0,
        healthByStatus: createEmptySourceHealthRollup(),
        needsAttentionCount: 0,
        recentIngestionSuccessRate: null,
        recentConnectorErrors: 0,
        totalOpenJobs: 0,
      },
      providers: [],
      sources: [],
    });

    const response = await adminRequest(app).get("/ingestion/source-health?recentHours=24");

    expect(response.status).toBe(200);
    expect(sourceHealthOverviewService.getSourceHealthOverview).toHaveBeenCalledWith({
      recentWindowHours: 24,
    });
  });

  it("returns 400 for invalid recentHours", async () => {
    const response = await adminRequest(app).get("/ingestion/source-health?recentHours=abc");

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("recentHours");
  });
});

describe("GET /ingestion/sources", () => {
  beforeEach(() => {
    vi.mocked(companySourceManagementService.listAllCompanySourcesForIngestion).mockReset();
  });

  it("returns 200 with cross-company sources", async () => {
    const payload = {
      sources: [
        {
          id: companySourceId,
          companyId: "company_1",
          company: { id: "company_1", name: "Orb", slug: "orb" },
          provider: "ashby",
          externalId: "orb",
          displayName: null,
          enabled: true,
          lastSuccessfulRunAt: now,
          createdAt: now,
          updatedAt: now,
          healthStatus: "healthy" as const,
          healthLabel: "Healthy",
          lastRunAt: now,
          lastRunStatus: "success",
          lastFailureAt: null,
          lastFailureMessage: null,
          isStale: false,
          staleAfter: now,
        },
      ],
    };
    vi.mocked(companySourceManagementService.listAllCompanySourcesForIngestion).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app).get("/ingestion/sources");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sources: [
        {
          ...payload.sources[0],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
          lastSuccessfulRunAt: now.toISOString(),
          lastRunAt: now.toISOString(),
          staleAfter: now.toISOString(),
        },
      ],
    });
    expect(companySourceManagementService.listAllCompanySourcesForIngestion).toHaveBeenCalledWith({
      limit: undefined,
    });
  });
});

describe("POST /ingestion/sources/batch-runs", () => {
  beforeEach(() => {
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockReset();
    vi.mocked(ingestionEnqueueService.enqueueCompanySourceIngestion).mockReset();
  });

  it("returns 202 with per-source results on success", async () => {
    const payload = {
      summary: { total: 1, queued: 1, failed: 0 },
      results: [
        {
          companySourceId,
          status: "queued" as const,
          companyId: "company_1",
          companyName: "Orb",
          provider: "ashby",
          externalId: "orb",
          displayName: null,
          jobId: "job_1",
          queueName: "ingestion",
          jobName: "ingest-company-source",
          triggeredBy: "admin-ui",
          ingestionRunId: null,
        },
      ],
    };
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post("/ingestion/sources/batch-runs")
      .send({ companySourceIds: [companySourceId], triggeredBy: "admin-ui" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(payload);
    expect(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).toHaveBeenCalledWith(
      [companySourceId],
      { triggeredBy: "admin-ui" },
    );
  });

  it("returns 400 for invalid request bodies", async () => {
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockResolvedValue(
      "invalid",
    );

    const response = await adminRequest(app)
      .post("/ingestion/sources/batch-runs")
      .send({ companySourceIds: [] });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("companySourceIds");
  });

  it("returns 400 when too many source ids are submitted", async () => {
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockResolvedValue(
      "too_many",
    );

    const response = await adminRequest(app)
      .post("/ingestion/sources/batch-runs")
      .send({ companySourceIds: ["src_1"] });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("at most");
  });

  it("routes batch-runs before the parameterized enqueue route", async () => {
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockResolvedValue({
      summary: { total: 0, queued: 0, failed: 0 },
      results: [],
    });

    const response = await adminRequest(app).post("/ingestion/sources/batch-runs").send({
      companySourceIds: ["src_1"],
    });

    expect(response.status).toBe(202);
    expect(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).toHaveBeenCalled();
    expect(ingestionEnqueueService.enqueueCompanySourceIngestion).not.toHaveBeenCalled();
  });
});

describe("ingestion admin authorization", () => {
  beforeEach(() => {
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockReset();
    vi.mocked(companySourceManagementService.listAllCompanySourcesForIngestion).mockReset();
    vi.mocked(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).mockReset();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(ingestionService.listIngestionRunsForCompanySource).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin requests", async () => {
    const response = await request(app)
      .get(`/ingestion/sources/${companySourceId}/runs`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Admin access required" });
    expect(ingestionService.listIngestionRunsForCompanySource).not.toHaveBeenCalled();
  });

  it("allows admin requests to reach the route handler", async () => {
    const payload = mockIngestionRunListResult({ runs: [] });
    vi.mocked(ingestionService.listIngestionRunsForCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app).get(
      `/ingestion/sources/${companySourceId}/runs`,
    );

    expect(response.status).toBe(200);
    expect(ingestionService.listIngestionRunsForCompanySource).toHaveBeenCalled();
  });

  it("returns 401 for unauthenticated batch list requests", async () => {
    const response = await request(app).get("/ingestion/sources");

    expect(response.status).toBe(401);
    expect(companySourceManagementService.listAllCompanySourcesForIngestion).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin batch enqueue requests", async () => {
    const response = await request(app)
      .post("/ingestion/sources/batch-runs")
      .set("Cookie", authCookie(nonAdminUserId))
      .send({ companySourceIds: [companySourceId] });

    expect(response.status).toBe(403);
    expect(ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion).not.toHaveBeenCalled();
  });
});
