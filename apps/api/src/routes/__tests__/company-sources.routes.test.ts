import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/company-source-registration.service.js", () => ({
  companySourceRegistrationService: {
    registerGreenhouseSource: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { CompanySourceRegistrationError } from "../../services/company-source-registration.errors.js";
import { companySourceRegistrationService } from "../../services/company-source-registration.service.js";
import type { RegisterCompanySourceResult } from "../../services/company-source-registration.service.js";

const app = createApp();
const companyId = "company_stripe";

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
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockReset();
  });

  it("returns 200 with the registration result on success", async () => {
    const payload = mockRegisterResult();
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockResolvedValue(
      payload,
    );

    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://boards.greenhouse.io/stripe" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(payload)));
    expect(
      companySourceRegistrationService.registerGreenhouseSource,
    ).toHaveBeenCalledWith({
      companyId,
      input: "https://boards.greenhouse.io/stripe",
    });
  });

  it("returns 400 when the request body is missing input", async () => {
    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include a non-empty "input" string',
    });
    expect(
      companySourceRegistrationService.registerGreenhouseSource,
    ).not.toHaveBeenCalled();
  });

  it("returns 404 when the company is not found", async () => {
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "COMPANY_NOT_FOUND",
        `Company "${companyId}" was not found`,
      ),
    );

    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "stripe" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company "${companyId}" was not found`,
    });
  });

  it("returns 400 for invalid source input", async () => {
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "INVALID_SOURCE_INPUT",
        "Greenhouse board token must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
      ),
    );

    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "bad token" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        "Greenhouse board token must be 1–128 characters and contain only letters, numbers, underscores, or hyphens",
    });
  });

  it("returns 400 for unsupported provider input", async () => {
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockRejectedValue(
      new CompanySourceRegistrationError(
        "UNSUPPORTED_PROVIDER",
        "Lever sources are not supported yet",
      ),
    );

    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "https://jobs.lever.co/acme" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Lever sources are not supported yet",
    });
  });

  it("returns 500 when the service throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(companySourceRegistrationService.registerGreenhouseSource).mockRejectedValue(
      new Error("database unavailable"),
    );

    const response = await request(app)
      .post(`/companies/${companyId}/sources/register`)
      .send({ input: "stripe" });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    errorSpy.mockRestore();
  });
});
