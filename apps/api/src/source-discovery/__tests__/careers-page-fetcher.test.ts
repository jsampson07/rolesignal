import { describe, expect, it, vi } from "vitest";

import {
  CareersPageFetchError,
  fetchCareersPageHtml,
} from "../careers-page-fetcher.js";

function mockResponse(params: {
  ok: boolean;
  status: number;
  body: string;
  url?: string;
  contentLength?: string;
}): Response {
  return {
    ok: params.ok,
    status: params.status,
    url: params.url ?? "https://example.com/careers",
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length" ? (params.contentLength ?? null) : null,
    },
    text: async () => params.body,
  } as Response;
}

describe("fetchCareersPageHtml", () => {
  it("returns HTML on success", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      mockResponse({
        ok: true,
        status: 200,
        body: "<html>careers</html>",
        url: "https://example.com/careers",
      }),
    );

    const result = await fetchCareersPageHtml("https://example.com/careers", { fetchFn });

    expect(result).toEqual({
      finalUrl: "https://example.com/careers",
      html: "<html>careers</html>",
      fetchedAt: expect.any(Date),
    });
    expect(fetchFn).toHaveBeenCalledWith(
      "https://example.com/careers",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Accept: "text/html,*/*",
        }),
      }),
    );
  });

  it("throws HTTP_ERROR for non-2xx responses", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      mockResponse({
        ok: false,
        status: 404,
        body: "not found",
      }),
    );

    await expect(
      fetchCareersPageHtml("https://example.com/careers", { fetchFn }),
    ).rejects.toMatchObject({
      code: "HTTP_ERROR",
      message: expect.stringContaining("status 404"),
    });
  });

  it("throws NETWORK_ERROR when fetch fails", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("timeout"));

    await expect(
      fetchCareersPageHtml("https://example.com/careers", { fetchFn }),
    ).rejects.toBeInstanceOf(CareersPageFetchError);

    await expect(
      fetchCareersPageHtml("https://example.com/careers", { fetchFn }),
    ).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
  });

  it("throws RESPONSE_TOO_LARGE when content-length exceeds the limit", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      mockResponse({
        ok: true,
        status: 200,
        body: "small",
        contentLength: String(3 * 1024 * 1024),
      }),
    );

    await expect(
      fetchCareersPageHtml("https://example.com/careers", { fetchFn }),
    ).rejects.toMatchObject({
      code: "RESPONSE_TOO_LARGE",
    });
  });
});
