import { afterEach, describe, expect, it, vi } from "vitest";

import {
  bulkConvertSourceDiscoveries,
  convertSourceDiscovery,
  fetchActionableSourceDiscoveries,
  fetchSourceDiscoveries,
  rejectSourceDiscovery,
  runSourceDiscovery,
  SourceDiscoveriesRequestError,
} from "../source-discoveries.js";

const companyId = "company_acme";
const discoveryId = "disc_1";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("source-discoveries API helpers", () => {
  describe("fetchSourceDiscoveries", () => {
    it("requests the company source discoveries list endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ discoveries: [] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await fetchSourceDiscoveries(companyId);

      expect(fetchMock).toHaveBeenCalledWith(
        `/companies/${companyId}/source-discoveries`,
        { credentials: "include" },
      );
    });

    it("throws SourceDiscoveriesRequestError with API error message", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 404,
          json: async () => ({ error: "Company not found" }),
        }),
      );

      await expect(fetchSourceDiscoveries(companyId)).rejects.toThrow(
        SourceDiscoveriesRequestError,
      );
      await expect(fetchSourceDiscoveries(companyId)).rejects.toThrow("Company not found");
    });
  });

  describe("runSourceDiscovery", () => {
    it("posts to the run endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          companyId,
          careersUrl: "https://acme.example/careers",
          scannedAt: "2026-06-13T12:00:00.000Z",
          candidates: [],
          skipped: [],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await runSourceDiscovery(companyId);

      expect(fetchMock).toHaveBeenCalledWith(
        `/companies/${companyId}/source-discoveries/run`,
        { method: "POST", credentials: "include" },
      );
    });
  });

  describe("rejectSourceDiscovery", () => {
    it("posts to the reject endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          discovery: {
            id: discoveryId,
            status: "rejected",
          },
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await rejectSourceDiscovery(companyId, discoveryId);

      expect(fetchMock).toHaveBeenCalledWith(
        `/companies/${companyId}/source-discoveries/${discoveryId}/reject`,
        { method: "POST", credentials: "include" },
      );
    });
  });

  describe("convertSourceDiscovery", () => {
    it("posts to the convert endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          discovery: { id: discoveryId, status: "converted" },
          companySource: { id: "src_1", outcome: "created" },
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await convertSourceDiscovery(companyId, discoveryId);

      expect(fetchMock).toHaveBeenCalledWith(
        `/companies/${companyId}/source-discoveries/${discoveryId}/convert`,
        { method: "POST", credentials: "include" },
      );
    });
  });

  describe("fetchActionableSourceDiscoveries", () => {
    it("requests the actionable discoveries endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ discoveries: [] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await fetchActionableSourceDiscoveries();

      expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/actionable", {
        credentials: "include",
      });
    });

    it("passes a limit query parameter when provided", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ discoveries: [] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await fetchActionableSourceDiscoveries(25);

      expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/actionable?limit=25", {
        credentials: "include",
      });
    });
  });

  describe("bulkConvertSourceDiscoveries", () => {
    it("posts discoveryIds to the bulk convert endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          summary: { total: 1, succeeded: 1, failed: 0, created: 1, reused: 0 },
          results: [],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await bulkConvertSourceDiscoveries([discoveryId]);

      expect(fetchMock).toHaveBeenCalledWith("/source-discoveries/bulk-convert", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discoveryIds: [discoveryId] }),
      });
    });
  });
});
