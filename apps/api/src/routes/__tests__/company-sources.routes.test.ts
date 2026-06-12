import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../services/company-source-registration.service.js", () => ({
  companySourceRegistrationService: {
    registerCompanySource: vi.fn(),
  },
}));

vi.mock("../../services/company-source-management.service.js", () => ({
  companySourceManagementService: {
    listCompanySources: vi.fn(),
    getCompanySource: vi.fn(),
    updateCompanySource: vi.fn(),
  },
  parseUpdateCompanySourceBody: vi.fn(),
}));

import { createApp } from "../../app.js";
import {
  adminRequest,
  authCookie,
  nonAdminUserId,
  useAdminRouteTestEnv,
} from "./admin-auth.helpers.js";
import { CompanySourceManagementError } from "../../services/company-source-management.errors.js";
import {
  companySourceManagementService,
  parseUpdateCompanySourceBody,
} from "../../services/company-source-management.service.js";
import type { CompanySourceResponse } from "../../types/company-source.types.js";
import { CompanySourceRegistrationError } from "../../services/company-source-registration.errors.js";
import { companySourceRegistrationService } from "../../services/company-source-registration.service.js";
import type { RegisterCompanySourceResult } from "../../services/company-source-registration.service.js";

const app = createApp();

useAdminRouteTestEnv();

const companyId = "company_stripe";
const sourceId = "src_abc";
const now = new Date("2026-06-02T12:00:00.000Z");

function mockCompanySourceResponse(
  overrides?: Partial<CompanySourceResponse>,
): CompanySourceResponse {
  return {
    id: sourceId,
    companyId,
    provider: "greenhouse",
    externalId: "stripe",
    displayName: "Stripe Greenhouse board",
    enabled: true,
    lastSuccessfulRunAt: now,
    createdAt: now,
    updatedAt: now,
    healthStatus: "healthy",
    healthLabel: "Healthy",
    lastRunAt: now,
    lastRunStatus: "success",
    lastFailureAt: null,
    lastFailureMessage: null,
    isStale: false,
    staleAfter: new Date(now.getTime() + 7_200_000),
    ...overrides,
  };
}

function mockRegisterResult(
  overrides?: Partial<RegisterCompanySourceResult>,
): RegisterCompanySourceResult {
  return {
    id: "src_abc",
    companyId,
    provider: "greenhouse",
    externalId: "stripe",
    displayName: "Stripe Greenhouse board",
    enabled: true,
    outcome: "created",
    ...overrides,
  };
}

describe("POST /companies/:companyId/sources/register", () => {
  beforeEach(() => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockReset();
  });

  it("returns 200 with the registration result on success", async () => {
    const payload = mockRegisterResult();
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://boards.greenhouse.io/stripe" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(
      companySourceRegistrationService.registerCompanySource,
    ).toHaveBeenCalledWith({
      companyId,
      input: "https://boards.greenhouse.io/stripe",
      provider: "greenhouse",
    });
  });

  it("returns 400 when the request body is missing input", async () => {
    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        'Request body must include a non-empty "input" string and an optional "provider" of "greenhouse", "lever", or "ashby"',
    });
    expect(
      companySourceRegistrationService.registerCompanySource,
    ).not.toHaveBeenCalled();
  });

  it("returns 404 when the company is not found", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "COMPANY_NOT_FOUND",
        `Company "${companyId}" was not found`,
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "stripe" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company "${companyId}" was not found`,
    });
  });

  it("returns 400 for invalid source input", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "INVALID_SOURCE_INPUT",
        "Greenhouse board token must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "bad token" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        "Greenhouse board token must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
    });
  });

  it("returns 400 when Greenhouse source verification fails", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        "Unable to verify this Greenhouse source. Please check the board token or URL.",
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "nonexistentboardxyz123" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Unable to verify this Greenhouse source. Please check the board token or URL.",
    });
  });

  it("returns 400 for unsupported provider input", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "UNSUPPORTED_PROVIDER",
        "Lever sources are not supported yet",
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://jobs.lever.co/acme" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Lever sources are not supported yet",
    });
  });

  it("forwards provider: lever to the registration service", async () => {
    const payload = mockRegisterResult({
      provider: "lever",
      externalId: "acme",
      displayName: "Stripe Lever site",
    });
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://jobs.lever.co/acme", provider: "lever" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(
      companySourceRegistrationService.registerCompanySource,
    ).toHaveBeenCalledWith({
      companyId,
      input: "https://jobs.lever.co/acme",
      provider: "lever",
    });
  });

  it("forwards provider: ashby to the registration service", async () => {
    const payload = mockRegisterResult({
      provider: "ashby",
      externalId: "exampleco",
      displayName: "Stripe Ashby job board",
    });
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockResolvedValue(
      payload,
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://jobs.ashbyhq.com/exampleco", provider: "ashby" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(
      companySourceRegistrationService.registerCompanySource,
    ).toHaveBeenCalledWith({
      companyId,
      input: "https://jobs.ashbyhq.com/exampleco",
      provider: "ashby",
    });
  });

  it("returns 400 when provider is invalid", async () => {
    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "acme", provider: "workday" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        'Request body must include a non-empty "input" string and an optional "provider" of "greenhouse", "lever", or "ashby"',
    });
    expect(
      companySourceRegistrationService.registerCompanySource,
    ).not.toHaveBeenCalled();
  });

  it("returns 400 when Ashby source verification fails", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        "Unable to verify this Ashby source. Please check the job board slug or URL.",
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "nonexistentboardxyz123", provider: "ashby" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Unable to verify this Ashby source. Please check the job board slug or URL.",
    });
  });

  it("returns 400 when Lever source verification fails", async () => {
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        "Unable to verify this Lever source. Please check the site slug or URL.",
      ),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "nonexistentsitexyz123", provider: "lever" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Unable to verify this Lever source. Please check the site slug or URL.",
    });
  });

  it("returns 500 when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(companySourceRegistrationService.registerCompanySource).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await adminRequest(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "stripe" });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});

describe("GET /companies/:companyId/sources", () => {
  beforeEach(() => {
    vi.mocked(companySourceManagementService.listCompanySources).mockReset();
  });

  it("returns 200 with sources on success", async () => {
    const source = mockCompanySourceResponse();
    vi.mocked(companySourceManagementService.listCompanySources).mockResolvedValue([source]);

    const response = await adminRequest(app).get(`/companies/${companyId}/sources`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      sources: [JSON.parse(JSON.stringify(source))],
    });
    expect(companySourceManagementService.listCompanySources).toHaveBeenCalledWith(companyId);
  });

  it("returns 404 when the company is not found", async () => {
    vi.mocked(companySourceManagementService.listCompanySources).mockRejectedValue(
      new CompanySourceManagementError(
        "COMPANY_NOT_FOUND",
        `Company "${companyId}" was not found`,
      ),
    );

    const response = await adminRequest(app).get(`/companies/${companyId}/sources`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company "${companyId}" was not found`,
    });
  });

  it("returns 500 when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(companySourceManagementService.listCompanySources).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await adminRequest(app).get(`/companies/${companyId}/sources`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});

describe("GET /companies/:companyId/sources/:sourceId", () => {
  beforeEach(() => {
    vi.mocked(companySourceManagementService.getCompanySource).mockReset();
  });

  it("returns 200 with the source on success", async () => {
    const source = mockCompanySourceResponse();
    vi.mocked(companySourceManagementService.getCompanySource).mockResolvedValue(source);

    const response = await adminRequest(app).get(`/companies/${companyId}/sources/${sourceId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(source)));
    expect(companySourceManagementService.getCompanySource).toHaveBeenCalledWith(
      companyId,
      sourceId,
    );
  });

  it("returns 404 when the source is not found", async () => {
    vi.mocked(companySourceManagementService.getCompanySource).mockRejectedValue(
      new CompanySourceManagementError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${sourceId}" was not found`,
      ),
    );

    const response = await adminRequest(app).get(`/companies/${companyId}/sources/${sourceId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company source "${sourceId}" was not found`,
    });
  });
});

describe("PATCH /companies/:companyId/sources/:sourceId", () => {
  beforeEach(() => {
    vi.mocked(parseUpdateCompanySourceBody).mockReset();
    vi.mocked(companySourceManagementService.updateCompanySource).mockReset();
  });

  it("returns 200 with the updated source on success", async () => {
    const source = mockCompanySourceResponse({ enabled: false });
    vi.mocked(parseUpdateCompanySourceBody).mockReturnValue({ enabled: false });
    vi.mocked(companySourceManagementService.updateCompanySource).mockResolvedValue(source);

    const response = await adminRequest(app)
      .patch(`/companies/${companyId}/sources/${sourceId}`)
      .send({ enabled: false });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(source)));
    expect(companySourceManagementService.updateCompanySource).toHaveBeenCalledWith(
      companyId,
      sourceId,
      { enabled: false },
    );
  });

  it("returns 400 when the request body has no editable fields", async () => {
    vi.mocked(parseUpdateCompanySourceBody).mockReturnValue(null);

    const response = await adminRequest(app)
      .patch(`/companies/${companyId}/sources/${sourceId}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        'Request body must include at least one of "enabled" (boolean) or "displayName" (string or null)',
    });
    expect(companySourceManagementService.updateCompanySource).not.toHaveBeenCalled();
  });

  it("returns 404 when the source is not found", async () => {
    vi.mocked(parseUpdateCompanySourceBody).mockReturnValue({ enabled: false });
    vi.mocked(companySourceManagementService.updateCompanySource).mockRejectedValue(
      new CompanySourceManagementError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${sourceId}" was not found`,
      ),
    );

    const response = await adminRequest(app)
      .patch(`/companies/${companyId}/sources/${sourceId}`)
      .send({ enabled: false });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company source "${sourceId}" was not found`,
    });
  });

  it("returns 500 when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(parseUpdateCompanySourceBody).mockReturnValue({ enabled: false });
    vi.mocked(companySourceManagementService.updateCompanySource).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await adminRequest(app)
      .patch(`/companies/${companyId}/sources/${sourceId}`)
      .send({ enabled: false });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});

describe("company-sources admin authorization", () => {
  beforeEach(() => {
    vi.mocked(companySourceManagementService.listCompanySources).mockReset();
  });

  it("returns 401 for unauthenticated list requests", async () => {
    const response = await request(app).get(`/companies/${companyId}/sources`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(companySourceManagementService.listCompanySources).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin list requests", async () => {
    const response = await request(app)
      .get(`/companies/${companyId}/sources`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Admin access required" });
    expect(companySourceManagementService.listCompanySources).not.toHaveBeenCalled();
  });

  it("allows admin list requests to reach the route handler", async () => {
    vi.mocked(companySourceManagementService.listCompanySources).mockResolvedValue([]);

    const response = await adminRequest(app).get(`/companies/${companyId}/sources`);

    expect(response.status).toBe(200);
    expect(companySourceManagementService.listCompanySources).toHaveBeenCalledWith(companyId);
  });
});
