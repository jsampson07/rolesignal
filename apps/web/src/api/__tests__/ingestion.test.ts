import { afterEach, describe, expect, it, vi } from "vitest";

import {
  batchEnqueueIngestion,
  fetchIngestionSources,
  fetchSourceHealthOverview,
  IngestionRequestError,
} from "../ingestion.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ingestion API helpers", () => {
  describe("fetchIngestionSources", () => {
    it("requests the cross-company ingestion sources list endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ sources: [] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await fetchIngestionSources();

      expect(fetchMock).toHaveBeenCalledWith("/ingestion/sources?limit=500", {
        credentials: "include",
      });
    });

    it("throws IngestionRequestError with API error message", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => ({ error: "Internal server error" }),
        }),
      );

      await expect(fetchIngestionSources()).rejects.toThrow(IngestionRequestError);
      await expect(fetchIngestionSources()).rejects.toThrow("Internal server error");
    });
  });

  describe("fetchSourceHealthOverview", () => {
    it("requests the source health overview endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          generatedAt: "2026-06-18T12:00:00.000Z",
          options: {
            recentWindowHours: 168,
            staleThresholdMs: 7_200_000,
            recentWindowSince: "2026-06-11T12:00:00.000Z",
          },
          summary: {
            totalSources: 0,
            enabledSources: 0,
            disabledSources: 0,
            healthByStatus: {
              healthy: 0,
              stale: 0,
              failing: 0,
              never_run: 0,
              running: 0,
              disabled: 0,
            },
            needsAttentionCount: 0,
            recentIngestionSuccessRate: null,
            recentConnectorErrors: 0,
            totalOpenJobs: 0,
          },
          providers: [],
          sources: [],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await fetchSourceHealthOverview();

      expect(fetchMock).toHaveBeenCalledWith("/ingestion/source-health?recentHours=168", {
        credentials: "include",
      });
    });
  });

  describe("batchEnqueueIngestion", () => {
    it("posts to the batch-runs endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          summary: { total: 1, queued: 1, failed: 0 },
          results: [],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await batchEnqueueIngestion(["src_1"], "admin-ui");

      expect(fetchMock).toHaveBeenCalledWith("/ingestion/sources/batch-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ companySourceIds: ["src_1"], triggeredBy: "admin-ui" }),
      });
    });

    it("throws IngestionRequestError for invalid requests", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({ error: "Invalid companySourceIds" }),
        }),
      );

      await expect(batchEnqueueIngestion([])).rejects.toThrow("Invalid companySourceIds");
    });
  });
});
