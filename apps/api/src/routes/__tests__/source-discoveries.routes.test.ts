import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findById: vi.fn(),
  },
}));

vi.mock("../../services/source-discovery.service.js", () => ({
  sourceDiscoveryService: {
    runDiscoveryForCompany: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { sourceDiscoveryService } from "../../services/source-discovery.service.js";
import { SourceDiscoveryError } from "../../services/source-discovery.errors.js";
import {
  adminRequest,
  authCookie,
  nonAdminUserId,
  useAdminRouteTestEnv,
} from "./admin-auth.helpers.js";

const app = createApp();
const companyId = "company_acme";

useAdminRouteTestEnv();

describe("POST /companies/:companyId/source-discoveries/run", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockReset();
  });

  it("returns 200 with discovery results for admin requests", async () => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockResolvedValue({
      companyId,
      careersUrl: "https://acme.example/careers",
      scannedAt: "2026-06-13T12:00:00.000Z",
      candidates: [
        {
          id: "disc_1",
          provider: "greenhouse",
          externalId: "acme",
          sourceUrl: "https://boards.greenhouse.io/acme",
          status: "pending",
          confidence: 0.95,
          outcome: "created",
        },
      ],
      skipped: [],
    });

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/run`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      companyId,
      careersUrl: "https://acme.example/careers",
      scannedAt: "2026-06-13T12:00:00.000Z",
      candidates: [
        {
          id: "disc_1",
          provider: "greenhouse",
          externalId: "acme",
          sourceUrl: "https://boards.greenhouse.io/acme",
          status: "pending",
          confidence: 0.95,
          outcome: "created",
        },
      ],
      skipped: [],
    });
    expect(sourceDiscoveryService.runDiscoveryForCompany).toHaveBeenCalledWith(companyId);
  });

  it("returns 404 when the company is not found", async () => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockRejectedValue(
      new SourceDiscoveryError("COMPANY_NOT_FOUND", `Company "${companyId}" was not found`),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/run`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: `Company "${companyId}" was not found`,
    });
  });

  it("returns 400 when the company has no careers URL", async () => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockRejectedValue(
      new SourceDiscoveryError(
        "MISSING_CAREERS_URL",
        `Company "${companyId}" does not have a careers URL`,
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/run`,
    );

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: `Company "${companyId}" does not have a careers URL`,
    });
  });

  it("returns 400 when the careers page fetch fails", async () => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockRejectedValue(
      new SourceDiscoveryError(
        "CAREERS_PAGE_FETCH_FAILED",
        'Careers page request failed with status 500 for "https://acme.example/careers"',
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/run`,
    );

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error:
        'Careers page request failed with status 500 for "https://acme.example/careers"',
    });
  });
});

describe("POST /companies/:companyId/source-discoveries/run admin authorization", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockReset();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).post(
      `/companies/${companyId}/source-discoveries/run`,
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(sourceDiscoveryService.runDiscoveryForCompany).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin requests", async () => {
    const response = await request(app)
      .post(`/companies/${companyId}/source-discoveries/run`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Admin access required" });
    expect(sourceDiscoveryService.runDiscoveryForCompany).not.toHaveBeenCalled();
  });
});
