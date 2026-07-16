import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SearchResponse } from "../../types/search.js";
import {
  SEARCH_RESTORE_CONTEXT_KEY,
  SEARCH_RESTORE_MAX_LIMIT,
  SEARCH_RESTORE_PREFETCH_TIMEOUT_MS,
  SEARCH_RESTORE_READY_KEY,
  claimSearchRestoreSideEffects,
  clearSearchRestoreContext,
  clearSearchRestoreReady,
  prefetchSearchRestore,
  prepareSearchRestoreAfterAuth,
  readSearchRestoreContext,
  resetSearchRestoreTakeCacheForTests,
  resolveRestoreScrollJobId,
  stashSearchRestoreContext,
  stashSearchRestoreReady,
  takeSearchRestoreReady,
  type SearchRestoreContext,
} from "../searchRestore.js";

vi.mock("../../api/search.js", () => ({
  searchJobs: vi.fn(),
}));

import { searchJobs } from "../../api/search.js";

function makeSearchResponse(overrides: Partial<SearchResponse> = {}): SearchResponse {
  return {
    query: "software engineer",
    companySlugs: ["acme"],
    results: [
      {
        job: {
          id: "job_1",
          companyId: "co_1",
          title: "Software Engineer",
          description: null,
          location: null,
          jobUrl: null,
          roleFamily: null,
          seniority: null,
          employmentType: null,
          experienceMinYears: null,
          experienceMaxYears: null,
          experienceRequirementText: null,
          experienceConfidence: null,
          skills: [],
          status: "open",
          firstSeenAt: "2026-01-01T00:00:00.000Z",
          lastSeenAt: "2026-01-01T00:00:00.000Z",
          closedAt: null,
          reopenedAt: null,
          missingRunCount: 0,
          externalJobId: null,
          companySourceId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          company: {
            id: "co_1",
            name: "Acme",
            slug: "acme",
            websiteUrl: null,
          },
        },
        score: 1,
        matchedSignals: [],
        penalties: [],
      },
    ],
    meta: {
      resultCount: 1,
      totalMatches: 1,
      returnedCount: 1,
      limit: 25,
      offset: 0,
      hasMore: false,
    },
    ...overrides,
  };
}

describe("searchRestore helpers", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    resetSearchRestoreTakeCacheForTests();
    vi.mocked(searchJobs).mockReset();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const sampleContext: SearchRestoreContext = {
    query: "entry level software engineer",
    companySlugs: ["acme", "globex"],
    loadedResultCount: 25,
    anchorJobId: "job_42",
    anchorIndex: 7,
    scrollY: 480,
  };

  it("stashes and reads restore context", () => {
    stashSearchRestoreContext(sampleContext);

    expect(readSearchRestoreContext()).toEqual(sampleContext);
    expect(store.has(SEARCH_RESTORE_CONTEXT_KEY)).toBe(true);
  });

  it("clears restore context", () => {
    stashSearchRestoreContext(sampleContext);
    clearSearchRestoreContext();

    expect(readSearchRestoreContext()).toBeNull();
  });

  it("takes ready payload once and returns the same value on remount-style re-take", () => {
    const ready = {
      ...sampleContext,
      searchResponse: makeSearchResponse(),
    };
    stashSearchRestoreReady(ready);

    expect(takeSearchRestoreReady()).toEqual(ready);
    expect(store.has(SEARCH_RESTORE_READY_KEY)).toBe(false);
    expect(takeSearchRestoreReady()).toEqual(ready);
  });

  it("clears ready payload from storage", () => {
    stashSearchRestoreReady({
      ...sampleContext,
      searchResponse: null,
    });
    clearSearchRestoreReady();

    resetSearchRestoreTakeCacheForTests();
    expect(takeSearchRestoreReady()).toBeNull();
  });

  it("resolves scroll target to the next surviving job at the prior index", () => {
    const results = [{ job: { id: "a" } }, { job: { id: "c" } }, { job: { id: "d" } }];

    expect(resolveRestoreScrollJobId(results, "b", 1)).toBe("c");
    expect(resolveRestoreScrollJobId(results, "a", 0)).toBe("a");
    expect(resolveRestoreScrollJobId([], "a", 0)).toBeNull();
  });

  it("claims restore side effects only once per payload", () => {
    const ready = {
      ...sampleContext,
      searchResponse: makeSearchResponse(),
    };

    expect(claimSearchRestoreSideEffects(ready)).toBe(true);
    expect(claimSearchRestoreSideEffects(ready)).toBe(false);
  });

  it("prefetches with a capped single-request limit", async () => {
    const response = makeSearchResponse();
    vi.mocked(searchJobs).mockResolvedValue(response);

    await expect(
      prefetchSearchRestore({
        ...sampleContext,
        loadedResultCount: 250,
      }),
    ).resolves.toEqual(response);

    expect(searchJobs).toHaveBeenCalledWith(sampleContext.query, sampleContext.companySlugs, {
      limit: SEARCH_RESTORE_MAX_LIMIT,
      offset: 0,
    });
  });

  it("returns null when prefetch times out", async () => {
    vi.useFakeTimers();
    vi.mocked(searchJobs).mockImplementation(
      () =>
        new Promise(() => {
          // Never resolves.
        }),
    );

    const pending = prefetchSearchRestore(sampleContext);
    await vi.advanceTimersByTimeAsync(SEARCH_RESTORE_PREFETCH_TIMEOUT_MS);
    await expect(pending).resolves.toBeNull();
  });

  it("prepares a ready payload after auth and clears context", async () => {
    const response = makeSearchResponse();
    vi.mocked(searchJobs).mockResolvedValue(response);
    stashSearchRestoreContext(sampleContext);

    const ready = await prepareSearchRestoreAfterAuth();

    expect(ready).toEqual({
      query: sampleContext.query,
      companySlugs: sampleContext.companySlugs,
      anchorJobId: sampleContext.anchorJobId,
      anchorIndex: sampleContext.anchorIndex,
      scrollY: sampleContext.scrollY,
      searchResponse: response,
    });
    expect(readSearchRestoreContext()).toBeNull();
    expect(takeSearchRestoreReady()).toEqual(ready);
  });

  it("prepares a degraded ready payload when prefetch fails", async () => {
    vi.mocked(searchJobs).mockRejectedValue(new Error("network"));
    stashSearchRestoreContext(sampleContext);

    const ready = await prepareSearchRestoreAfterAuth();

    expect(ready).toEqual({
      query: sampleContext.query,
      companySlugs: sampleContext.companySlugs,
      anchorJobId: sampleContext.anchorJobId,
      anchorIndex: sampleContext.anchorIndex,
      scrollY: sampleContext.scrollY,
      searchResponse: null,
    });
  });

  it("returns null from prepare when no restore context exists", async () => {
    await expect(prepareSearchRestoreAfterAuth()).resolves.toBeNull();
    expect(searchJobs).not.toHaveBeenCalled();
  });
});
