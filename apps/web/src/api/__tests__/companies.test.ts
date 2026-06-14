import { afterEach, describe, expect, it, vi } from "vitest";

import {
  bulkImportCompanies,
  CompaniesRequestError,
} from "../companies.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("companies API helpers", () => {
  describe("bulkImportCompanies", () => {
    it("posts to the bulk import endpoint with credentials", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          summary: { total: 1, created: 1, reused: 0, failed: 0 },
          results: [],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await bulkImportCompanies({
        rows: [{ name: "Acme Corp" }],
      });

      expect(fetchMock).toHaveBeenCalledWith("/companies/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rows: [{ name: "Acme Corp" }] }),
      });
    });

    it("throws CompaniesRequestError with API error message", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({ error: "Bulk import supports at most 500 rows per request" }),
        }),
      );

      await expect(
        bulkImportCompanies({ rows: [{ name: "Acme Corp" }] }),
      ).rejects.toThrow(CompaniesRequestError);
      await expect(
        bulkImportCompanies({ rows: [{ name: "Acme Corp" }] }),
      ).rejects.toThrow("Bulk import supports at most 500 rows per request");
    });
  });
});
