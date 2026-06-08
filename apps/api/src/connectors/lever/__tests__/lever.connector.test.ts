import { describe, expect, it, vi } from "vitest";

import { AtsConnectorError } from "../../errors.js";
import type { CompanySourceConfig } from "../../types.js";
import fixture from "../__fixtures__/postings-list.json" with { type: "json" };
import {
  buildLeverPostingsUrl,
  createLeverConnector,
  validateLeverConfig,
  verifyLeverSite,
} from "../lever.connector.js";

const validConfig: CompanySourceConfig = {
  companySourceId: "src_123",
  companyId: "company_456",
  provider: "lever",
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

describe("buildLeverPostingsUrl", () => {
  it("builds the global Lever postings URL with mode=json", () => {
    expect(buildLeverPostingsUrl("example co")).toBe(
      "https://api.lever.co/v0/postings/example%20co?mode=json",
    );
  });

  it("includes skip and limit pagination query params", () => {
    expect(buildLeverPostingsUrl("exampleco", { skip: 100, limit: 100 })).toBe(
      "https://api.lever.co/v0/postings/exampleco?mode=json&skip=100&limit=100",
    );
  });
});

describe("validateLeverConfig", () => {
  it("accepts a valid Lever company source config", () => {
    expect(validateLeverConfig(validConfig)).toEqual(validConfig);
  });

  it("rejects non-object config", () => {
    expect(() => validateLeverConfig(null)).toThrow(AtsConnectorError);
    expect(() => validateLeverConfig("invalid")).toThrow(
      "Company source config must be an object",
    );
  });

  it("rejects wrong provider", () => {
    expect(() =>
      validateLeverConfig({
        ...validConfig,
        provider: "greenhouse",
      }),
    ).toThrow('Expected provider "lever", received "greenhouse"');
  });

  it("rejects missing required string fields", () => {
    expect(() =>
      validateLeverConfig({
        ...validConfig,
        externalId: "",
      }),
    ).toThrow('Company source config field "externalId" must be a non-empty string');
  });

  it("rejects non-boolean enabled flag", () => {
    expect(() =>
      validateLeverConfig({
        ...validConfig,
        enabled: "true",
      }),
    ).toThrow('Company source config field "enabled" must be a boolean');
  });
});

describe("createLeverConnector.fetchJobs", () => {
  it("maps fixture payload into ConnectorFetchResult using injected fetchFn", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    const connector = createLeverConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(
      "https://api.lever.co/v0/postings/exampleco?mode=json&skip=0&limit=100",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );

    expect(result.provider).toBe("lever");
    expect(result.externalId).toBe("exampleco");
    expect(result.fetchedAt).toBeInstanceOf(Date);
    expect(result.jobs).toHaveLength(3);
    expect(result.jobs[0]?.externalJobId).toBe("a1b2c3d4-1111-2222-3333-444455556666");
    expect(result.rawByExternalJobId["b2c3d4e5-2222-3333-4444-555566667777"]).toEqual(
      fixture[1],
    );
  });

  it("paginates until a page returns fewer results than the page limit", async () => {
    const pageOne = Array.from({ length: 100 }, (_, index) => ({
      id: `page-one-${index}`,
      text: `Job ${index}`,
      hostedUrl: `https://jobs.lever.co/exampleco/page-one-${index}`,
    }));
    const pageTwo = [
      {
        id: "page-two-0",
        text: "Final job",
        hostedUrl: "https://jobs.lever.co/exampleco/page-two-0",
      },
    ];

    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(mockFetchResponse(pageOne))
      .mockResolvedValueOnce(mockFetchResponse(pageTwo));
    const connector = createLeverConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn).toHaveBeenNthCalledWith(
      1,
      "https://api.lever.co/v0/postings/exampleco?mode=json&skip=0&limit=100",
      expect.any(Object),
    );
    expect(fetchFn).toHaveBeenNthCalledWith(
      2,
      "https://api.lever.co/v0/postings/exampleco?mode=json&skip=100&limit=100",
      expect.any(Object),
    );
    expect(result.jobs).toHaveLength(101);
    expect(result.jobs[100]?.externalJobId).toBe("page-two-0");
  });

  it("terminates safely when the first page is empty", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse([]));
    const connector = createLeverConnector({ fetchFn });

    const result = await connector.fetchJobs(validConfig);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result.jobs).toEqual([]);
  });

  it("throws a retryable error for HTTP 429 responses", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ message: "rate limited" }, 429));
    const connector = createLeverConnector({ fetchFn });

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
    const connector = createLeverConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("throws a retryable error when fetch fails at the network layer", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));
    const connector = createLeverConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("throws a parse error when the response body is not a JSON array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));
    const connector = createLeverConnector({ fetchFn });

    await expect(connector.fetchJobs(validConfig)).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});

describe("verifyLeverSite", () => {
  it("accepts a valid postings array without mapping jobs", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse(fixture));
    await expect(verifyLeverSite("exampleco", { fetchFn })).resolves.toBeUndefined();
    expect(fetchFn).toHaveBeenCalledWith(
      "https://api.lever.co/v0/postings/exampleco?mode=json&skip=0&limit=100",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );
  });

  it("accepts an empty postings array", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse([]));
    await expect(verifyLeverSite("exampleco", { fetchFn })).resolves.toBeUndefined();
  });

  it("rejects HTTP 404 responses for nonexistent sites", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(mockFetchResponse({ status: 404, error: "Not found" }, 404));

    await expect(verifyLeverSite("nonexistentsitexyz123", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "HTTP_404",
      retryable: false,
    });
  });

  it("rejects network failures", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("connection reset"));

    await expect(verifyLeverSite("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("rejects responses that are not JSON arrays", async () => {
    const fetchFn = vi.fn().mockResolvedValue(mockFetchResponse({ jobs: "bad" }));

    await expect(verifyLeverSite("exampleco", { fetchFn })).rejects.toMatchObject({
      name: "AtsConnectorError",
      code: "PARSE_ERROR",
      retryable: false,
    });
  });
});
