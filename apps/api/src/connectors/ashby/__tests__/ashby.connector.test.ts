import { describe, expect, it, vi } from "vitest";

import { AtsConnectorError } from "../../errors.js";
import type { CompanySourceConfig } from "../../types.js";
import fixture from "../__fixtures__/job-board.json" with { type: "json" };
import {
  buildAshbyJobBoardUrl,
  createAshbyConnector,
  validateAshbyConfig,
  verifyAshbyJobBoard,
} from "../ashby.connector.js";

const validConfig: CompanySourceConfig = {
  companySourceId: "src_123",
  companyId: "company_456",
  provider: "ashby",
  externalId: "exampleco",
  enabled: true,
};

function mockFetchResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe("buildAshbyJobBoardUrl", () => {
  it("builds the Ashby job board URL with encoded external id", () => {
    expect(buildAshbyJobBoardUrl("example co")).toBe(
      "https://api.ashbyhq.com/posting-api/job-board/example%20co",
    );
  });
});

describe("validateAshbyConfig", () => {
  it("accepts a valid Ashby company source config", () => {
    expect(validateAshbyConfig(validConfig)).toEqual(validConfig);
  });

  it("rejects non-object config", () => {
    expect(() => validateAshbyConfig(null)).toThrow(AtsConnectorError);
    expect(() => validateAshbyConfig("invalid")).toThrow(
      "Company source config must be an object",
    );
  });

  it("rejects wrong provider", () => {
    expect(() =>
      validateAshbyConfig({
        ...validConfig,
        provider: "greenhouse",
      }),
    ).toThrow('Expected provider "ashby", received "greenhouse"');
  });

  it("rejects missing required string fields", () => {
    expect(() =>
      validateAshbyConfig({
        ...validConfig,
        externalId: "",
      }),
    ).toThrow('Company source config field "externalId" must be a non-empty string');
  });

  it("rejects non-boolean enabled flag", () => {
    expect(() =>
      validateAshbyConfig({
        ...validConfig,
        enabled: "true",
      }),
    ).toThrow('Company source config field "enabled" must be a boolean');
  });
});

describe("createAshbyConnector.fetchJobs", () => {
  it("maps fixture payload into ConnectorFetchResult using injected fetchFn", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    const connector = createAshbyConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(
      "https://api.ashbyhq.com/posting-api/job-board/exampleco",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );

    expect(result.provider).toBe("ashby");
    expect(result.externalId).toBe("exampleco");
    expect(result.fetchedAt).toBeInstanceOf(Date);
    expect(result.jobs).toHaveLength(3);
    expect(result.jobs[0]?.externalJobId).toBe("a1b2c3d4-1111-2222-3333-444455556666");
    expect(result.rawByExternalJobId["b2c3d4e5-2222-3333-4444-555566667777"]).toEqual(
      fixture.jobs[1],
    );
  });

  it("treats an empty jobs array as a successful empty board", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      mockFetchResponse({ apiVersion: "1", jobs: [] }),
    );
    const connector = createAshbyConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result.jobs).toEqual([]);
    expect(result.rawByExternalJobId).toEqual({});
  });

  it("throws a retryable error for HTTP 429 responses", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ message: "rate limited" }, 429));
    const connector = createAshbyConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_429",
      retryable: true,
    });
  });

  it("throws a non-retryable error for HTTP 404 responses", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ message: "not found" }, 404));
    const connector = createAshbyConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("throws a retryable error when fetch fails at the network layer", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));
    const connector = createAshbyConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("throws a parse error when the response body is missing a jobs array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));
    const connector = createAshbyConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});

describe("verifyAshbyJobBoard", () => {
  it("accepts a valid job board response without mapping jobs", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    await expect(verifyAshbyJobBoard("exampleco", { fetchFn })).resolves.toBeUndefined();
    expect(fetchFn).toHaveBeenCalledWith(
      "https://api.ashbyhq.com/posting-api/job-board/exampleco",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );
  });

  it("accepts an empty jobs array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      mockFetchResponse({ apiVersion: "1", jobs: [] }),
    );
    await expect(verifyAshbyJobBoard("exampleco", { fetchFn })).resolves.toBeUndefined();
  });

  it("rejects HTTP 404 responses for nonexistent job boards", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ status: 404, error: "Not found" }, 404));

    await expect(verifyAshbyJobBoard("nonexistentboardxyz123", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("rejects network failures", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));

    await expect(verifyAshbyJobBoard("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("rejects responses that do not include a jobs array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));

    await expect(verifyAshbyJobBoard("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});
