import { describe, expect, it, vi } from "vitest";

import { AtsConnectorError } from "../../errors.js";
import type { CompanySourceConfig } from "../../types.js";
import fixture from "../__fixtures__/jobs-list.json" with { type: "json" };
import {
  createGreenhouseConnector,
  validateGreenhouseConfig,
  verifyGreenhouseBoard,
} from "../greenhouse.connector.js";

const validConfig: CompanySourceConfig = {
  companySourceId: "src_123",
  companyId: "company_456",
  provider: "greenhouse",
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

describe("validateGreenhouseConfig", () => {
  it("accepts a valid Greenhouse company source config", () => {
    expect(validateGreenhouseConfig(validConfig)).toEqual(validConfig);
  });

  it("rejects non-object config", () => {
    expect(() => validateGreenhouseConfig(null)).toThrow(AtsConnectorError);
    expect(() => validateGreenhouseConfig("invalid")).toThrow(
      "Company source config must be an object",
    );
  });

  it("rejects wrong provider", () => {
    expect(() =>
      validateGreenhouseConfig({
        ...validConfig,
        provider: "lever",
      }),
    ).toThrow('Expected provider "greenhouse", received "lever"');
  });

  it("rejects missing required string fields", () => {
    expect(() =>
      validateGreenhouseConfig({
        ...validConfig,
        externalId: "",
      }),
    ).toThrow('Company source config field "externalId" must be a non-empty string');
  });

  it("rejects non-boolean enabled flag", () => {
    expect(() =>
      validateGreenhouseConfig({
        ...validConfig,
        enabled: "true",
      }),
    ).toThrow('Company source config field "enabled" must be a boolean');
  });
});

describe("createGreenhouseConnector.fetchJobs", () => {
  it("maps fixture payload into ConnectorFetchResult using injected fetchFn", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    const connector = createGreenhouseConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledWith(
      "https://boards-api.greenhouse.io/v1/boards/exampleco/jobs?content=true",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );

    expect(result.provider).toBe("greenhouse");
    expect(result.externalId).toBe("exampleco");
    expect(result.fetchedAt).toBeInstanceOf(Date);
    expect(result.jobs).toHaveLength(3);
    expect(result.jobs[0]?.externalJobId).toBe("4012345001");
    expect(result.rawByExternalJobId["4012345002"]).toEqual(fixture.jobs[1]);
  });

  it("throws a retryable error for HTTP 429 responses", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ message: "rate limited" }, 429));
    const connector = createGreenhouseConnector({ fetchFn });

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
    const connector = createGreenhouseConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("throws a retryable error when fetch fails at the network layer", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));
    const connector = createGreenhouseConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("throws a parse error when the response body is not a jobs list", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));
    const connector = createGreenhouseConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});

describe("verifyGreenhouseBoard", () => {
  it("accepts a valid jobs list response without mapping jobs", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    await expect(verifyGreenhouseBoard("exampleco", { fetchFn })).resolves.toBeUndefined();
    expect(fetchFn).toHaveBeenCalledWith(
      "https://boards-api.greenhouse.io/v1/boards/exampleco/jobs?content=true",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );
  });

  it("accepts an empty jobs array (e.g. boards like test that return 200 with no postings)", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ jobs: [], meta: { total: 0 } }));
    await expect(verifyGreenhouseBoard("test", { fetchFn })).resolves.toBeUndefined();
  });

  it("rejects HTTP 404 responses for nonexistent boards", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ status: 404, error: "Job not found" }, 404));

    await expect(verifyGreenhouseBoard("nonexistentboardxyz123", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("rejects network failures", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));

    await expect(verifyGreenhouseBoard("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("rejects responses without a jobs array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));

    await expect(verifyGreenhouseBoard("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});
