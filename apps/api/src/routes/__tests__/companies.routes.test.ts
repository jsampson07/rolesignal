import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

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
import {
  adminRequest,
  authCookie,
  nonAdminUserId,
  useAdminRouteTestEnv,
} from "./admin-auth.helpers.js";

const app = createApp();
const now = new Date("2026-06-03T12:00:00.000Z");

useAdminRouteTestEnv();

function mockCompanyResponse(overrides?: Partial<CompanyResponse>): CompanyResponse {
  return {
    id: "company_new",
    name: "Acme Corp",
    slug: "acme-corp",
    websiteUrl: null,
    careersUrl: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("GET /companies", () => {
  beforeEach(() => {
    vi.mocked(companyService.listCompanies).mockReset();
  });

  it("returns 200 without authentication", async () => {
    const company = mockCompanyResponse();
    vi.mocked(companyService.listCompanies).mockResolvedValue([company]);

    const response = await request(app).get("/companies");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      companies: [
        {
          ...company,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
    });
    expect(companyService.listCompanies).toHaveBeenCalled();
  });
});

describe("POST /companies", () => {
  beforeEach(() => {
    vi.mocked(companyService.createCompany).mockReset();
  });

  it("returns 201 with the created company on success", async () => {
    const company = mockCompanyResponse();
    vi.mocked(companyService.createCompany).mockResolvedValue(company);

    const response = await adminRequest(app)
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

  it("forwards careersUrl to the service when provided", async () => {
    const company = mockCompanyResponse({
      careersUrl: "https://acme.example/careers",
    });
    vi.mocked(companyService.createCompany).mockResolvedValue(company);

    const response = await adminRequest(app).post("/companies").send({
      name: "Acme Corp",
      careersUrl: "https://acme.example/careers",
    });

    expect(response.status).toBe(201);
    expect(companyService.createCompany).toHaveBeenCalledWith({
      name: "Acme Corp",
      careersUrl: "https://acme.example/careers",
    });
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await adminRequest(app).post("/companies").send({ name: "   " });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include a non-empty "name" string',
    });
    expect(companyService.createCompany).not.toHaveBeenCalled();
  });

  it("returns 400 when careersUrl has an invalid type", async () => {
    const response = await adminRequest(app)
      .post("/companies")
      .send({ name: "Acme Corp", careersUrl: 123 });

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

    const response = await adminRequest(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Company name is required" });
  });

  it("returns 400 when the service rejects an invalid careers URL", async () => {
    vi.mocked(companyService.createCompany).mockRejectedValue(
      new CompanyError("INVALID_INPUT", "Careers URL must be a valid http:// or https:// URL"),
    );

    const response = await adminRequest(app)
      .post("/companies")
      .send({ name: "Acme Corp", careersUrl: "not-a-url" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Careers URL must be a valid http:// or https:// URL",
    });
  });

  it("returns 409 when the slug already exists", async () => {
    vi.mocked(companyService.createCompany).mockRejectedValue(
      new CompanyError("DUPLICATE_SLUG", 'A company with slug "acme-corp" already exists'),
    );

    const response = await adminRequest(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: 'A company with slug "acme-corp" already exists',
    });
  });
});

describe("POST /companies admin authorization", () => {
  beforeEach(() => {
    vi.mocked(companyService.createCompany).mockReset();
  });

  it("returns 401 for unauthenticated create requests", async () => {
    const response = await request(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(companyService.createCompany).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin create requests", async () => {
    const response = await request(app)
      .post("/companies")
      .set("Cookie", authCookie(nonAdminUserId))
      .send({ name: "Acme Corp" });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Admin access required" });
    expect(companyService.createCompany).not.toHaveBeenCalled();
  });

  it("allows admin create requests to reach the route handler", async () => {
    const company = mockCompanyResponse();
    vi.mocked(companyService.createCompany).mockResolvedValue(company);

    const response = await adminRequest(app).post("/companies").send({ name: "Acme Corp" });

    expect(response.status).toBe(201);
    expect(companyService.createCompany).toHaveBeenCalled();
  });
});
