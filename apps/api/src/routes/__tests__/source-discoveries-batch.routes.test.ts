import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../services/source-discovery-batch.service.js", () => ({
  sourceDiscoveryBatchService: {
    createBatchRun: vi.fn(),
    getBatchRun: vi.fn(),
    listBatchRuns: vi.fn(),
  },
}));

vi.mock("../../services/source-discovery-review.service.js", () => ({
  sourceDiscoveryReviewService: {
    listActionableDiscoveries: vi.fn(),
    bulkConvertDiscoveries: vi.fn(),
  },
}));

import type { SourceDiscoveryRunResponse } from "../../types/source-discovery-batch.types.js";
import {
  SOURCE_DISCOVERY_RUN_STATUS_QUEUED,
  SOURCE_DISCOVERY_RUN_STATUS_RUNNING,
} from "../../types/source-discovery-run-status.js";
import { createApp } from "../../app.js";
import { SourceDiscoveryBatchEnqueueUnavailableError } from "../../services/source-discovery-batch.errors.js";
import { SourceDiscoveryBatchError } from "../../services/source-discovery-batch.errors.js";
import { sourceDiscoveryBatchService } from "../../services/source-discovery-batch.service.js";
import { sourceDiscoveryReviewService } from "../../services/source-discovery-review.service.js";
import {
  adminRequest,
  authCookie,
  nonAdminUserId,
  useAdminRouteTestEnv,
} from "./admin-auth.helpers.js";

const app = createApp();
const now = new Date("2026-06-14T12:00:00.000Z");

function mockRunResponse(overrides?: Partial<SourceDiscoveryRunResponse>): SourceDiscoveryRunResponse {
  return {
    id: "run_1",
    status: SOURCE_DISCOVERY_RUN_STATUS_QUEUED,
    scope: "all_with_careers_url",
    companyIds: null,
    triggeredBy: "admin",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    startedAt: null,
    finishedAt: null,
    companiesConsidered: 0,
    companiesScanned: 0,
    companiesFailed: 0,
    companiesSkipped: 0,
    candidatesCreated: 0,
    candidatesUpdated: 0,
    candidatesSkipped: 0,
    errorMessage: null,
    failures: [],
    queueJobId: "job_1",
    ...overrides,
  };
}

useAdminRouteTestEnv();

describe("POST /source-discoveries/batch-runs", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockReset();
  });

  it("returns 202 with the queued run", async () => {
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockResolvedValue({
      run: mockRunResponse(),
    });

    const response = await adminRequest(app)
      .post("/source-discoveries/batch-runs")
      .send({ scope: "all_with_careers_url" });

    expect(response.status).toBe(202);
    expect(response.body.run.id).toBe("run_1");
    expect(sourceDiscoveryBatchService.createBatchRun).toHaveBeenCalledWith({
      scope: "all_with_careers_url",
      companyIds: undefined,
    });
  });

  it("returns 202 for a selected batch run", async () => {
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockResolvedValue({
      run: mockRunResponse({
        scope: "selected_companies",
        companyIds: ["company_a", "company_b"],
      }),
    });

    const response = await adminRequest(app)
      .post("/source-discoveries/batch-runs")
      .send({ scope: "selected_companies", companyIds: ["company_a", "company_b"] });

    expect(response.status).toBe(202);
    expect(response.body.run.scope).toBe("selected_companies");
    expect(sourceDiscoveryBatchService.createBatchRun).toHaveBeenCalledWith({
      scope: "selected_companies",
      companyIds: ["company_a", "company_b"],
    });
  });

  it("returns 400 for invalid selected company IDs", async () => {
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchError("UNKNOWN_COMPANY_IDS", "Unknown company IDs: missing"),
    );

    const response = await adminRequest(app)
      .post("/source-discoveries/batch-runs")
      .send({ scope: "selected_companies", companyIds: ["missing"] });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("Unknown company IDs");
  });

  it("returns 409 when a batch is already active", async () => {
    const activeRun = mockRunResponse({
      status: SOURCE_DISCOVERY_RUN_STATUS_RUNNING,
      startedAt: now.toISOString(),
    });
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchError("BATCH_ALREADY_RUNNING", "already running", { activeRun }),
    );

    const response = await adminRequest(app).post("/source-discoveries/batch-runs").send({});

    expect(response.status).toBe(409);
    expect(response.body.activeRun.status).toBe("running");
  });

  it("returns 503 when the queue is unavailable", async () => {
    vi.mocked(sourceDiscoveryBatchService.createBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchEnqueueUnavailableError("Source discovery queue is unavailable"),
    );

    const response = await adminRequest(app).post("/source-discoveries/batch-runs").send({});

    expect(response.status).toBe(503);
    expect(response.body.error).toContain("unavailable");
  });

  it("requires admin auth", async () => {
    const response = await request(app)
      .post("/source-discoveries/batch-runs")
      .set("Cookie", authCookie(nonAdminUserId))
      .send({});

    expect(response.status).toBe(403);
    expect(sourceDiscoveryBatchService.createBatchRun).not.toHaveBeenCalled();
  });
});

describe("GET /source-discoveries/batch-runs/:runId", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryBatchService.getBatchRun).mockReset();
  });

  it("returns run detail", async () => {
    vi.mocked(sourceDiscoveryBatchService.getBatchRun).mockResolvedValue({
      run: mockRunResponse({ status: "completed" }),
    });

    const response = await adminRequest(app).get("/source-discoveries/batch-runs/run_1");

    expect(response.status).toBe(200);
    expect(response.body.run.status).toBe("completed");
  });

  it("returns 404 when the run is missing", async () => {
    vi.mocked(sourceDiscoveryBatchService.getBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchError("RUN_NOT_FOUND", "missing"),
    );

    const response = await adminRequest(app).get("/source-discoveries/batch-runs/missing");

    expect(response.status).toBe(404);
  });
});

describe("GET /source-discoveries/batch-runs", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryBatchService.listBatchRuns).mockReset();
  });

  it("returns recent runs", async () => {
    vi.mocked(sourceDiscoveryBatchService.listBatchRuns).mockResolvedValue({
      runs: [mockRunResponse()],
    });

    const response = await adminRequest(app).get("/source-discoveries/batch-runs");

    expect(response.status).toBe(200);
    expect(response.body.runs).toHaveLength(1);
    expect(sourceDiscoveryBatchService.listBatchRuns).toHaveBeenCalledWith(undefined);
  });
});

describe("GET /source-discoveries/actionable", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.listActionableDiscoveries).mockReset();
  });

  it("returns actionable discoveries", async () => {
    vi.mocked(sourceDiscoveryReviewService.listActionableDiscoveries).mockResolvedValue({
      discoveries: [],
    });

    const response = await adminRequest(app).get("/source-discoveries/actionable");

    expect(response.status).toBe(200);
    expect(response.body.discoveries).toEqual([]);
    expect(sourceDiscoveryReviewService.listActionableDiscoveries).toHaveBeenCalledWith({
      limit: undefined,
    });
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).get("/source-discoveries/actionable");

    expect(response.status).toBe(401);
    expect(sourceDiscoveryReviewService.listActionableDiscoveries).not.toHaveBeenCalled();
  });
});

describe("POST /source-discoveries/bulk-convert", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.bulkConvertDiscoveries).mockReset();
  });

  it("returns 200 with per-item results", async () => {
    vi.mocked(sourceDiscoveryReviewService.bulkConvertDiscoveries).mockResolvedValue({
      summary: { total: 1, succeeded: 1, failed: 0, created: 1, reused: 0 },
      results: [
        {
          discoveryId: "disc_1",
          status: "succeeded",
          outcome: "created",
          discovery: {
            id: "disc_1",
            status: "converted",
          },
          companySource: {
            id: "src_1",
            outcome: "created",
          },
        },
      ],
    } as never);

    const response = await adminRequest(app)
      .post("/source-discoveries/bulk-convert")
      .send({ discoveryIds: ["disc_1"] });

    expect(response.status).toBe(200);
    expect(response.body.summary.succeeded).toBe(1);
    expect(sourceDiscoveryReviewService.bulkConvertDiscoveries).toHaveBeenCalledWith(["disc_1"]);
  });

  it("returns 400 for invalid body", async () => {
    vi.mocked(sourceDiscoveryReviewService.bulkConvertDiscoveries).mockResolvedValue("invalid");

    const response = await adminRequest(app)
      .post("/source-discoveries/bulk-convert")
      .send({ discoveryIds: [] });

    expect(response.status).toBe(400);
  });

  it("returns 400 when too many discoveries are requested", async () => {
    vi.mocked(sourceDiscoveryReviewService.bulkConvertDiscoveries).mockResolvedValue("too_many");

    const response = await adminRequest(app)
      .post("/source-discoveries/bulk-convert")
      .send({ discoveryIds: ["disc_1"] });

    expect(response.status).toBe(400);
    expect(response.body.error).toContain("100");
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app)
      .post("/source-discoveries/bulk-convert")
      .send({ discoveryIds: ["disc_1"] });

    expect(response.status).toBe(401);
    expect(sourceDiscoveryReviewService.bulkConvertDiscoveries).not.toHaveBeenCalled();
  });
});
