import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/company.service.js", () => ({
  companyService: {
    listCompanies: vi.fn(),
    createCompany: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { CompanyError } from "../../services/company.errors.js";
import { companyService } from "../../services/company.service.js";
import type { CompanyResponse } from "../../types/company.types.js";

const app = createApp();
const now = new Date("2026-06-03T12:00:00.000Z");

function mockCompanyResponse(overrides?: Partial<CompanyResponse>): CompanyResponse {
  return {
    id: "company_new",
    name: "Acme Corp",
    slug: "acme-corp",
    websiteUrl: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("POST /companies", () => {
  beforeEach(() => {
    vi.mocked(companyService.createCompany).mockReset();
  });

  it("returns 201 with the created company on success", async () => {
    const company = mockCompanyResponse();
    vi.mocked(companyService.createCompany).mockResolvedValue(company);

    const response = await request(app)
      .post("/companies")
      .send({ name: "Acme Corp" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      company: {
        ...company,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
    expect(companyService.createCompany).toHaveBeenCalledWith({ name: "Acme Corp" });
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await request(app).post("/companies").send({ name: "   " });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include a non-empty "name" string',
    });
    expect(companyService.createCompany).not.toHaveBeenCalled();
  });

  it("returns 400 when the service rejects invalid input", async () => {
    vi.mocked(companyService.createCompany).mockRejectedValue(
      new CompanyError("INVALID_INPUT", "Company name is required"),
    );

    const response = await request(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Company name is required" });
  });

  it("returns 409 when the slug already exists", async () => {
    vi.mocked(companyService.createCompany).mockRejectedValue(
      new CompanyError("DUPLICATE_SLUG", 'A company with slug "acme-corp" already exists'),
    );

    const response = await request(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: 'A company with slug "acme-corp" already exists',
    });
  });
});
