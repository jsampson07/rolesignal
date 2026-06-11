import type {
  SavedSearchCheckStatusResponse,
  SavedSearchRunCriteria,
  SavedSearchRunResponse,
} from "../types/saved-search.types.js";

export type SavedSearchCriteriaSource = {
  query: string;
  companySlugs: string[];
  lastAcknowledgedRunId: string | null;
  lastViewedNewMatchesRunId: string | null;
};

export type LatestRunForCheckStatus = {
  id: string;
  query: string;
  companySlugs: string[];
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  matchCount: number;
  newMatchCount: number;
};

export function savedSearchCriteriaMatch(
  left: Pick<SavedSearchCriteriaSource, "query" | "companySlugs">,
  right: Pick<SavedSearchRunCriteria, "query" | "companySlugs">,
): boolean {
  if (left.query.trim() !== right.query.trim()) {
    return false;
  }

  if (left.companySlugs.length !== right.companySlugs.length) {
    return false;
  }

  const selected = new Set(right.companySlugs);
  return left.companySlugs.every((slug) => selected.has(slug));
}

export function resolveSavedSearchCheckTimestamp(run: {
  finishedAt: Date | null;
  startedAt: Date;
}): Date {
  return run.finishedAt ?? run.startedAt;
}

export function toSavedSearchRunResponse(run: LatestRunForCheckStatus): SavedSearchRunResponse {
  return {
    id: run.id,
    savedSearchId: "",
    query: run.query,
    companySlugs: run.companySlugs,
    status: run.status,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    matchCount: run.matchCount,
    newMatchCount: run.newMatchCount,
  };
}

export function buildSavedSearchCheckStatus(
  savedSearch: SavedSearchCriteriaSource,
  latestRun: LatestRunForCheckStatus | null,
): SavedSearchCheckStatusResponse {
  if (latestRun === null) {
    return {
      kind: "never_checked",
      unseenNewMatchCount: 0,
      latestRunId: null,
    };
  }

  const latestRunCriteria: SavedSearchRunCriteria = {
    query: latestRun.query,
    companySlugs: latestRun.companySlugs,
  };
  const criteriaStale = !savedSearchCriteriaMatch(savedSearch, latestRunCriteria);
  const lastCheckedAt = resolveSavedSearchCheckTimestamp(latestRun).toISOString();

  const latestRunNewMatchCount =
    !criteriaStale && latestRun.status === "success" ? latestRun.newMatchCount : 0;

  const unseenNewMatchCount =
    latestRunNewMatchCount > 0 && savedSearch.lastAcknowledgedRunId !== latestRun.id
      ? latestRunNewMatchCount
      : 0;

  const cardNewMatchCount =
    latestRunNewMatchCount > 0 && savedSearch.lastViewedNewMatchesRunId !== latestRun.id
      ? latestRunNewMatchCount
      : 0;

  return {
    kind: "summary",
    lastCheckedAt,
    matchCount: latestRun.matchCount,
    latestRunCriteria,
    latestRunId: latestRun.id,
    criteriaStale,
    unseenNewMatchCount,
    latestRunNewMatchCount,
    cardNewMatchCount,
  };
}
