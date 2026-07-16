import { searchJobs } from "../api/search.js";
import type { SearchResponse } from "../types/search.js";

export const SEARCH_RESTORE_CONTEXT_KEY = "rolesignal.searchRestoreContext";
export const SEARCH_RESTORE_READY_KEY = "rolesignal.searchRestoreReady";

/** Matches API MAX_SEARCH_LIMIT — do not block login on deeper Load more. */
export const SEARCH_RESTORE_MAX_LIMIT = 100;

/** Soft budget so sign-in never feels stuck on a slow search. */
export const SEARCH_RESTORE_PREFETCH_TIMEOUT_MS = 2500;

export type SearchRestoreContext = {
  query: string;
  companySlugs: string[];
  loadedResultCount: number;
  anchorJobId: string;
  /** Index of the applied job in the pre-auth results list. */
  anchorIndex: number;
  scrollY?: number;
};

export type SearchRestoreReady = {
  query: string;
  companySlugs: string[];
  anchorJobId: string;
  anchorIndex: number;
  scrollY?: number;
  /** Prefetched results; null means SearchPage should re-run the search. */
  searchResponse: SearchResponse | null;
};

/** Survives React Strict Mode remount after sessionStorage was cleared on first take. */
let takenReady: { value: SearchRestoreReady | null } | undefined;
/** Prevents duplicate degraded re-search / scroll work across Strict Mode remounts. */
let claimedSideEffectsKey: string | null = null;

function isSearchRestoreContext(value: unknown): value is SearchRestoreContext {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<SearchRestoreContext>;
  return (
    typeof candidate.query === "string" &&
    Array.isArray(candidate.companySlugs) &&
    candidate.companySlugs.every((slug) => typeof slug === "string") &&
    typeof candidate.loadedResultCount === "number" &&
    typeof candidate.anchorJobId === "string" &&
    typeof candidate.anchorIndex === "number"
  );
}

function isSearchRestoreReady(value: unknown): value is SearchRestoreReady {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<SearchRestoreReady>;
  if (
    typeof candidate.query !== "string" ||
    !Array.isArray(candidate.companySlugs) ||
    !candidate.companySlugs.every((slug) => typeof slug === "string") ||
    typeof candidate.anchorJobId !== "string" ||
    typeof candidate.anchorIndex !== "number"
  ) {
    return false;
  }
  return candidate.searchResponse === null || typeof candidate.searchResponse === "object";
}

export function stashSearchRestoreContext(context: SearchRestoreContext): void {
  takenReady = undefined;
  claimedSideEffectsKey = null;
  try {
    sessionStorage.setItem(SEARCH_RESTORE_CONTEXT_KEY, JSON.stringify(context));
  } catch {
    // Ignore storage failures (private mode / quota).
  }
}

export function readSearchRestoreContext(): SearchRestoreContext | null {
  try {
    const raw = sessionStorage.getItem(SEARCH_RESTORE_CONTEXT_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isSearchRestoreContext(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearSearchRestoreContext(): void {
  try {
    sessionStorage.removeItem(SEARCH_RESTORE_CONTEXT_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function stashSearchRestoreReady(ready: SearchRestoreReady): void {
  takenReady = undefined;
  claimedSideEffectsKey = null;
  try {
    sessionStorage.setItem(SEARCH_RESTORE_READY_KEY, JSON.stringify(ready));
  } catch {
    // Ignore storage failures.
  }
}

export function clearSearchRestoreReady(): void {
  try {
    sessionStorage.removeItem(SEARCH_RESTORE_READY_KEY);
  } catch {
    // Ignore storage failures.
  }
}

function readSearchRestoreReadyFromStorage(): SearchRestoreReady | null {
  try {
    const raw = sessionStorage.getItem(SEARCH_RESTORE_READY_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isSearchRestoreReady(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Consume the ready restore payload once per handoff cycle.
 * Safe under React Strict Mode remounts (same value returned until a new stash).
 */
export function takeSearchRestoreReady(): SearchRestoreReady | null {
  if (takenReady !== undefined) {
    return takenReady.value;
  }

  const value = readSearchRestoreReadyFromStorage();
  clearSearchRestoreReady();
  takenReady = { value };
  return value;
}

/** @internal Test helper — resets the in-memory take cache. */
export function resetSearchRestoreTakeCacheForTests(): void {
  takenReady = undefined;
  claimedSideEffectsKey = null;
}

/**
 * Claim one-time post-hydrate side effects (degraded re-search, scroll) for this ready payload.
 * Returns false if already claimed (e.g. Strict Mode remount).
 */
export function claimSearchRestoreSideEffects(ready: SearchRestoreReady): boolean {
  const key = `${ready.query}\0${ready.anchorJobId}\0${ready.anchorIndex}\0${ready.searchResponse ? "ready" : "pending"}`;
  if (claimedSideEffectsKey === key) {
    return false;
  }
  claimedSideEffectsKey = key;
  return true;
}

export async function prefetchSearchRestore(
  context: SearchRestoreContext,
): Promise<SearchResponse | null> {
  const trimmedQuery = context.query.trim();
  if (trimmedQuery.length === 0) {
    return null;
  }

  const limit = Math.min(
    Math.max(context.loadedResultCount, 1),
    SEARCH_RESTORE_MAX_LIMIT,
  );

  const searchPromise = searchJobs(trimmedQuery, context.companySlugs, {
    limit,
    offset: 0,
  }).then(
    (response) => ({ status: "ok" as const, response }),
    () => ({ status: "error" as const }),
  );

  const timeoutPromise = new Promise<{ status: "timeout" }>((resolve) => {
    setTimeout(() => {
      resolve({ status: "timeout" });
    }, SEARCH_RESTORE_PREFETCH_TIMEOUT_MS);
  });

  const outcome = await Promise.race([searchPromise, timeoutPromise]);
  return outcome.status === "ok" ? outcome.response : null;
}

/**
 * After auth + mark-applied: prefetch (capped) and stash a ready payload, or a
 * degraded query/filters-only payload when prefetch fails/times out.
 */
export async function prepareSearchRestoreAfterAuth(): Promise<SearchRestoreReady | null> {
  const context = readSearchRestoreContext();
  clearSearchRestoreContext();

  if (context === null) {
    return null;
  }

  const searchResponse = await prefetchSearchRestore(context);
  const ready: SearchRestoreReady = {
    query: context.query,
    companySlugs: context.companySlugs,
    anchorJobId: context.anchorJobId,
    anchorIndex: context.anchorIndex,
    scrollY: context.scrollY,
    searchResponse,
  };
  stashSearchRestoreReady(ready);
  return ready;
}

export function resolveRestoreScrollJobId(
  results: ReadonlyArray<{ job: { id: string } }>,
  anchorJobId: string,
  anchorIndex: number,
): string | null {
  if (results.length === 0) {
    return null;
  }

  if (results.some((result) => result.job.id === anchorJobId)) {
    return anchorJobId;
  }

  const index = Math.min(Math.max(anchorIndex, 0), results.length - 1);
  return results[index]?.job.id ?? null;
}

export function scrollToRestoredSearchPosition(ready: SearchRestoreReady): void {
  const jobId =
    ready.searchResponse !== null
      ? resolveRestoreScrollJobId(
          ready.searchResponse.results,
          ready.anchorJobId,
          ready.anchorIndex,
        )
      : null;

  if (jobId !== null) {
    const element = document.querySelector(`[data-job-id="${CSS.escape(jobId)}"]`);
    if (element instanceof HTMLElement) {
      element.scrollIntoView({ block: "center" });
      return;
    }
  }

  if (typeof ready.scrollY === "number" && Number.isFinite(ready.scrollY)) {
    window.scrollTo({ top: ready.scrollY });
  }
}
