export class CareersPageFetchError extends Error {
  readonly code: "NETWORK_ERROR" | "HTTP_ERROR" | "RESPONSE_TOO_LARGE";

  constructor(code: CareersPageFetchError["code"], message: string) {
    super(message);
    this.name = "CareersPageFetchError";
    this.code = code;
  }
}

export type CareersPageFetchResult = {
  finalUrl: string;
  html: string;
  fetchedAt: Date;
};

type FetchFn = typeof fetch;

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const USER_AGENT = "RoleSignal-SourceDiscovery/1.0";

export async function fetchCareersPageHtml(
  careersUrl: string,
  deps?: { fetchFn?: FetchFn; timeoutMs?: number },
): Promise<CareersPageFetchResult> {
  const fetchFn = deps?.fetchFn ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = deps?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchFn(careersUrl, {
      method: "GET",
      headers: {
        Accept: "text/html,*/*",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new CareersPageFetchError(
      "NETWORK_ERROR",
      `Failed to fetch careers page "${careersUrl}"`,
    );
  }

  if (!response.ok) {
    throw new CareersPageFetchError(
      "HTTP_ERROR",
      `Careers page request failed with status ${response.status} for "${careersUrl}"`,
    );
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
      throw new CareersPageFetchError(
        "RESPONSE_TOO_LARGE",
        `Careers page response exceeds ${MAX_RESPONSE_BYTES} bytes`,
      );
    }
  }

  const html = await response.text();
  if (html.length > MAX_RESPONSE_BYTES) {
    throw new CareersPageFetchError(
      "RESPONSE_TOO_LARGE",
      `Careers page response exceeds ${MAX_RESPONSE_BYTES} bytes`,
    );
  }

  return {
    finalUrl: response.url || careersUrl,
    html,
    fetchedAt: new Date(),
  };
}
