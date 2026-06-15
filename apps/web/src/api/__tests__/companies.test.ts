import { afterEach, describe, expect, it, vi } from "vitest";

import {
  bulkImportCompanies,
  CompaniesRequestError,
  fetchAdminCompanies,
  fetchCompanies,
  updateCompany,
} from "../companies.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("companies API helpers", () => {
  describe("fetchCompanies", () => {
    it("loads searchable companies from the default endpoint", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ companies: [{ id: "company_1", name: "Acme Corp" }] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await fetchCompanies();

      expect(fetchMock).toHaveBeenCalledWith("/companies");
      expect(result.companies).toHaveLength(1);
    });
  });

  describe("fetchAdminCompanies", () => {
    it("loads all companies from the admin scope endpoint with credentials", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ companies: [{ id: "company_1", name: "Acme Corp" }] }),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await fetchAdminCompanies();

      expect(fetchMock).toHaveBeenCalledWith("/companies?scope=all", {
        credentials: "include",
      });
      expect(result.companies).toHaveLength(1);
    });
  });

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

  describe("updateCompany", () => {
    it("patches the company endpoint with credentials", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          company: { id: "company_1", name: "Acme Corp" },
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await updateCompany("company_1", {
        name: "Acme Corp",
        careersUrl: "https://acme.example/careers",
      });

      expect(fetchMock).toHaveBeenCalledWith("/companies/company_1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: "Acme Corp",
          careersUrl: "https://acme.example/careers",
        }),
      });
    });

    it("throws CompaniesRequestError with API error message", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({
            error: "Careers URL must be a valid http:// or https:// URL",
          }),
        }),
      );

      await expect(
        updateCompany("company_1", { careersUrl: "not-a-url" }),
      ).rejects.toThrow(CompaniesRequestError);
      await expect(
        updateCompany("company_1", { careersUrl: "not-a-url" }),
      ).rejects.toThrow("Careers URL must be a valid http:// or https:// URL");
    });
  });
});
