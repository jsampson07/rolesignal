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

vi.mock("../../services/source-discovery-review.service.js", () => ({
  sourceDiscoveryReviewService: {
    listDiscoveries: vi.fn(),
    rejectDiscovery: vi.fn(),
    convertDiscovery: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import {
  GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
} from "../../services/company-source-registration.errors.js";
import { CompanySourceRegistrationError } from "../../services/company-source-registration.errors.js";
import { sourceDiscoveryReviewService } from "../../services/source-discovery-review.service.js";
import { SourceDiscoveryReviewError } from "../../services/source-discovery-review.errors.js";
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
const discoveryId = "disc_1";
const now = new Date("2026-06-13T12:00:00.000Z");

function mockDiscoveryResponse(overrides?: Record<string, unknown>) {
  return {
    id: discoveryId,
    companyId,
    companyName: "Acme Corp",
    websiteUrl: "https://acme.example",
    careersUrl: "https://acme.example/careers",
    provider: "greenhouse",
    externalId: "acme",
    sourceUrl: "https://boards.greenhouse.io/acme",
    status: "pending",
    confidence: 0.95,
    evidence: {},
    errorMessage: null,
    convertedCompanySourceId: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides,
  };
}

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

describe("GET /companies/:companyId/source-discoveries", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockReset();
  });

  it("returns 200 with discoveries for admin requests", async () => {
    const discovery = mockDiscoveryResponse();
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockResolvedValue({
      discoveries: [discovery as never],
    });

    const response = await adminRequest(app).get(
      `/companies/${companyId}/source-discoveries`,
    );

    expect(response.status).toBe(200);
    expect(response.body.discoveries).toHaveLength(1);
    expect(sourceDiscoveryReviewService.listDiscoveries).toHaveBeenCalledWith(companyId, {
      status: undefined,
    });
  });

  it("passes an optional status query filter", async () => {
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockResolvedValue({
      discoveries: [],
    });

    const response = await adminRequest(app).get(
      `/companies/${companyId}/source-discoveries?status=pending`,
    );

    expect(response.status).toBe(200);
    expect(sourceDiscoveryReviewService.listDiscoveries).toHaveBeenCalledWith(companyId, {
      status: "pending",
    });
  });

  it("returns 404 when the company is not found", async () => {
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockRejectedValue(
      new SourceDiscoveryReviewError("COMPANY_NOT_FOUND", `Company "${companyId}" was not found`),
    );

    const response = await adminRequest(app).get(
      `/companies/${companyId}/source-discoveries`,
    );

    expect(response.status).toBe(404);
  });

  it("returns 400 for an invalid status filter", async () => {
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockRejectedValue(
      new SourceDiscoveryReviewError("INVALID_STATUS_FILTER", "Invalid status filter"),
    );

    const response = await adminRequest(app).get(
      `/companies/${companyId}/source-discoveries?status=bogus`,
    );

    expect(response.status).toBe(400);
  });
});

describe("GET /companies/:companyId/source-discoveries admin authorization", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.listDiscoveries).mockReset();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).get(
      `/companies/${companyId}/source-discoveries`,
    );

    expect(response.status).toBe(401);
    expect(sourceDiscoveryReviewService.listDiscoveries).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin requests", async () => {
    const response = await request(app)
      .get(`/companies/${companyId}/source-discoveries`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(sourceDiscoveryReviewService.listDiscoveries).not.toHaveBeenCalled();
  });
});

describe("POST /companies/:companyId/source-discoveries/:discoveryId/reject", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.rejectDiscovery).mockReset();
  });

  it("returns 200 when rejecting a pending discovery", async () => {
    vi.mocked(sourceDiscoveryReviewService.rejectDiscovery).mockResolvedValue({
      discovery: mockDiscoveryResponse({ status: "rejected" }) as never,
    });

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/reject`,
    );

    expect(response.status).toBe(200);
    expect(response.body.discovery.status).toBe("rejected");
    expect(sourceDiscoveryReviewService.rejectDiscovery).toHaveBeenCalledWith(
      companyId,
      discoveryId,
    );
  });

  it("returns 409 when rejecting a converted discovery", async () => {
    vi.mocked(sourceDiscoveryReviewService.rejectDiscovery).mockRejectedValue(
      new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_ACTIONABLE",
        `Discovered source "${discoveryId}" has already been converted and cannot be rejected`,
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/reject`,
    );

    expect(response.status).toBe(409);
  });

  it("returns 404 when the discovery is not found", async () => {
    vi.mocked(sourceDiscoveryReviewService.rejectDiscovery).mockRejectedValue(
      new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_FOUND",
        `Discovered source "${discoveryId}" was not found`,
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/reject`,
    );

    expect(response.status).toBe(404);
  });
});

describe("POST /companies/:companyId/source-discoveries/:discoveryId/reject admin authorization", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.rejectDiscovery).mockReset();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/reject`,
    );

    expect(response.status).toBe(401);
    expect(sourceDiscoveryReviewService.rejectDiscovery).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin requests", async () => {
    const response = await request(app)
      .post(`/companies/${companyId}/source-discoveries/${discoveryId}/reject`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(sourceDiscoveryReviewService.rejectDiscovery).not.toHaveBeenCalled();
  });
});

describe("POST /companies/:companyId/source-discoveries/:discoveryId/convert", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.convertDiscovery).mockReset();
  });

  it("returns 200 when converting a pending discovery", async () => {
    vi.mocked(sourceDiscoveryReviewService.convertDiscovery).mockResolvedValue({
      discovery: mockDiscoveryResponse({
        status: "converted",
        convertedCompanySourceId: "src_1",
      }) as never,
      companySource: {
        id: "src_1",
        companyId,
        provider: "greenhouse",
        externalId: "acme",
        displayName: "Acme Corp Greenhouse board",
        enabled: true,
        outcome: "created",
      },
    });

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/convert`,
    );

    expect(response.status).toBe(200);
    expect(response.body.discovery.status).toBe("converted");
    expect(response.body.companySource.outcome).toBe("created");
    expect(sourceDiscoveryReviewService.convertDiscovery).toHaveBeenCalledWith(
      companyId,
      discoveryId,
    );
  });

  it("returns 409 when converting a rejected discovery", async () => {
    vi.mocked(sourceDiscoveryReviewService.convertDiscovery).mockRejectedValue(
      new SourceDiscoveryReviewError(
        "DISCOVERY_NOT_ACTIONABLE",
        `Discovered source "${discoveryId}" has been rejected and cannot be converted`,
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/convert`,
    );

    expect(response.status).toBe(409);
  });

  it("returns 400 when source verification fails", async () => {
    vi.mocked(sourceDiscoveryReviewService.convertDiscovery).mockRejectedValue(
      new CompanySourceRegistrationError(
        "SOURCE_VERIFICATION_FAILED",
        GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE,
      ),
    );

    const response = await adminRequest(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/convert`,
    );

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE);
  });
});

describe("POST /companies/:companyId/source-discoveries/:discoveryId/convert admin authorization", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryReviewService.convertDiscovery).mockReset();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const response = await request(app).post(
      `/companies/${companyId}/source-discoveries/${discoveryId}/convert`,
    );

    expect(response.status).toBe(401);
    expect(sourceDiscoveryReviewService.convertDiscovery).not.toHaveBeenCalled();
  });

  it("returns 403 for authenticated non-admin requests", async () => {
    const response = await request(app)
      .post(`/companies/${companyId}/source-discoveries/${discoveryId}/convert`)
      .set("Cookie", authCookie(nonAdminUserId));

    expect(response.status).toBe(403);
    expect(sourceDiscoveryReviewService.convertDiscovery).not.toHaveBeenCalled();
  });
});
