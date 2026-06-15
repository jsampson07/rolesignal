import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSourceDiscoveryBatchRun,
  fetchSourceDiscoveryBatchRun,
  fetchSourceDiscoveryBatchRuns,
  SourceDiscoveryBatchRequestError,
} from "../source-discovery-batch.js";

describe("source-discovery-batch API helpers", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("creates a batch run", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ run: { id: "run_1", status: "queued" } }),
    } as Response);

    const result = await createSourceDiscoveryBatchRun();

    expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/batch-runs", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "all_with_careers_url" }),
    });
    expect(result.run.id).toBe("run_1");
  });

  it("creates a selected batch run", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        run: { id: "run_2", status: "queued", scope: "selected_companies" },
      }),
    } as Response);

    const result = await createSourceDiscoveryBatchRun({
      scope: "selected_companies",
      companyIds: ["company_a", "company_b"],
    });

    expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/batch-runs", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "selected_companies",
        companyIds: ["company_a", "company_b"],
      }),
    });
    expect(result.run.id).toBe("run_2");
  });

  it("surfaces active run details from a 409 response", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: "already running",
        activeRun: { id: "run_active", status: "running" },
      }),
    } as Response);

    await expect(createSourceDiscoveryBatchRun()).rejects.toMatchObject({
      status: 409,
      activeRun: { id: "run_active", status: "running" },
    });
  });

  it("loads a batch run by id", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ run: { id: "run_1", status: "completed" } }),
    } as Response);

    const result = await fetchSourceDiscoveryBatchRun("run_1");

    expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/batch-runs/run_1", {
      credentials: "include",
    });
    expect(result.run.status).toBe("completed");
  });

  it("loads recent batch runs", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ runs: [{ id: "run_1", status: "completed" }] }),
    } as Response);

    const result = await fetchSourceDiscoveryBatchRuns(5);

    expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/batch-runs?limit=5", {
      credentials: "include",
    });
    expect(result.runs).toHaveLength(1);
  });

  it("throws SourceDiscoveryBatchRequestError on network failure", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("network"));

    await expect(fetchSourceDiscoveryBatchRuns()).rejects.toBeInstanceOf(
      SourceDiscoveryBatchRequestError,
    );
  });
});
