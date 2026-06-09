import type {
  SavedSearch,
  SavedSearchCheckStatusState,
  SavedSearchCheckSummary,
  SavedSearchRunCriteria,
  SavedSearchRunSummary,
  UpdateSavedSearchRequest,
} from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";

function formatCompanyList(names: string[]): string {
  if (names.length === 0) {
    return "all companies";
  }

  if (names.length === 1) {
    return names[0]!;
  }

  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

function companyNamesForSlugs(slugs: string[], companies: CompanyResponse[]): string[] {
  return slugs.map((slug) => companies.find((company) => company.slug === slug)?.name ?? slug);
}

function isSameLocalCalendarDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function savedSearchTitle(savedSearch: Pick<SavedSearch, "name" | "query">): string {
  return savedSearch.name ?? savedSearch.query;
}

export function savedSearchScopeLabel(
  companySlugs: string[],
  companies: CompanyResponse[],
): string {
  return formatCompanyList(companyNamesForSlugs(companySlugs, companies));
}

export function savedSearchMatchesFormState(
  savedSearch: Pick<SavedSearch, "query" | "companySlugs">,
  query: string,
  selectedCompanySlugs: string[],
): boolean {
  if (savedSearch.query.trim() !== query.trim()) {
    return false;
  }

  if (savedSearch.companySlugs.length !== selectedCompanySlugs.length) {
    return false;
  }

  const selected = new Set(selectedCompanySlugs);
  return savedSearch.companySlugs.every((slug) => selected.has(slug));
}

export function savedSearchCriteriaMatch(
  left: Pick<SavedSearch, "query" | "companySlugs">,
  right: Pick<SavedSearch, "query" | "companySlugs"> | SavedSearchRunCriteria,
): boolean {
  return savedSearchMatchesFormState(left, right.query, right.companySlugs);
}

export function savedSearchNameChanged(
  currentName: string | null,
  editedName: string,
): boolean {
  const resolvedCurrent = currentName?.trim() ?? null;
  const resolvedEdited = editedName.trim().length > 0 ? editedName.trim() : null;

  return resolvedEdited !== resolvedCurrent;
}

export type SavedSearchEditDraft = {
  name: string;
  query: string;
  companySlugs: string[];
};

export type SavedSearchEditPatchResult =
  | { kind: "no_changes" }
  | { kind: "invalid"; reason: "empty_query" }
  | {
      kind: "patch";
      payload: UpdateSavedSearchRequest;
      nameChanged: boolean;
      criteriaChanged: boolean;
    };

export function buildSavedSearchEditPatch(
  savedSearch: Pick<SavedSearch, "name" | "query" | "companySlugs">,
  draft: SavedSearchEditDraft,
): SavedSearchEditPatchResult {
  const nameChanged = savedSearchNameChanged(savedSearch.name, draft.name);
  const criteriaChanged = !savedSearchMatchesFormState(
    savedSearch,
    draft.query,
    draft.companySlugs,
  );

  if (!nameChanged && !criteriaChanged) {
    return { kind: "no_changes" };
  }

  if (criteriaChanged && draft.query.trim().length === 0) {
    return { kind: "invalid", reason: "empty_query" };
  }

  const payload: UpdateSavedSearchRequest = {};

  if (nameChanged) {
    payload.name = draft.name.trim().length > 0 ? draft.name.trim() : null;
  }

  if (criteriaChanged) {
    payload.query = draft.query.trim();
    payload.companySlugs = draft.companySlugs;
  }

  return {
    kind: "patch",
    payload,
    nameChanged,
    criteriaChanged,
  };
}

export function canSaveSavedSearchEdit(result: SavedSearchEditPatchResult): boolean {
  return result.kind === "patch";
}

export function savedSearchCheckStatusFromLatestRun(
  latestRun: SavedSearchRunSummary | undefined,
): SavedSearchCheckStatusState {
  const summary = savedSearchCheckSummaryFromLatestRun(latestRun);
  if (summary === null || latestRun === undefined) {
    return { kind: "never_checked" };
  }

  return {
    kind: "summary",
    summary,
    latestRunCriteria: {
      query: latestRun.query,
      companySlugs: latestRun.companySlugs,
    },
  };
}

export function isSavedSearchCheckCriteriaStale(
  savedSearch: Pick<SavedSearch, "query" | "companySlugs">,
  status: SavedSearchCheckStatusState | undefined,
): boolean {
  if (status?.kind !== "summary") {
    return false;
  }

  return !savedSearchCriteriaMatch(savedSearch, status.latestRunCriteria);
}

export function resolveSavedSearchCheckTimestamp(run: SavedSearchRunSummary): string {
  return run.finishedAt ?? run.startedAt;
}

export function savedSearchCheckSummaryFromLatestRun(
  latestRun: SavedSearchRunSummary | undefined,
): SavedSearchCheckSummary | null {
  if (latestRun === undefined) {
    return null;
  }

  return {
    lastCheckedAt: resolveSavedSearchCheckTimestamp(latestRun),
    newMatchCount: latestRun.newMatchCount,
    matchCount: latestRun.matchCount,
  };
}

export function formatLastCheckedLabel(lastCheckedAt: string | null, now: Date = new Date()): string {
  if (lastCheckedAt === null) {
    return "Never checked";
  }

  const checkedAt = new Date(lastCheckedAt);
  if (Number.isNaN(checkedAt.getTime())) {
    return "Last checked recently";
  }

  if (isSameLocalCalendarDay(checkedAt, now)) {
    return "Last checked today";
  }

  const formattedDate = checkedAt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return `Last checked ${formattedDate}`;
}

export function formatNewMatchLabel(newMatchCount: number): string {
  if (newMatchCount === 1) {
    return "1 new match";
  }

  if (newMatchCount > 1) {
    return `${newMatchCount} new matches`;
  }

  return "No new matches";
}

export function formatTotalMatchLabel(matchCount: number): string {
  return matchCount === 1 ? "1 match total" : `${matchCount} matches total`;
}

export type SavedSearchCheckStatusParts = {
  lastChecked: string | null;
  newMatchBadge: string | null;
  totalMatches: string | null;
  criteriaFreshnessNote: string | null;
  unavailable: boolean;
};

export const SAVED_SEARCH_CRITERIA_STALE_NOTE = "Updated since last check";

export function getSavedSearchCheckStatusParts(
  status: SavedSearchCheckStatusState | undefined,
  savedSearch?: Pick<SavedSearch, "query" | "companySlugs">,
): SavedSearchCheckStatusParts {
  if (status === undefined) {
    return {
      lastChecked: null,
      newMatchBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: false,
    };
  }

  if (status.kind === "never_checked") {
    return {
      lastChecked: "Never checked",
      newMatchBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: false,
    };
  }

  if (status.kind === "unavailable") {
    return {
      lastChecked: "Check status unavailable",
      newMatchBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: true,
    };
  }

  if (savedSearch !== undefined && isSavedSearchCheckCriteriaStale(savedSearch, status)) {
    return {
      lastChecked: null,
      newMatchBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: SAVED_SEARCH_CRITERIA_STALE_NOTE,
      unavailable: false,
    };
  }

  return {
    lastChecked: formatLastCheckedLabel(status.summary.lastCheckedAt),
    newMatchBadge:
      status.summary.newMatchCount > 0
        ? formatNewMatchLabel(status.summary.newMatchCount)
        : null,
    totalMatches: formatTotalMatchLabel(status.summary.matchCount),
    criteriaFreshnessNote: null,
    unavailable: false,
  };
}

export function formatSavedSearchCheckStatus(status: SavedSearchCheckStatusState): string | null {
  const parts = getSavedSearchCheckStatusParts(status);
  if (parts.unavailable) {
    return parts.lastChecked;
  }

  if (parts.lastChecked === "Never checked") {
    return parts.lastChecked;
  }

  const segments = [parts.lastChecked, parts.newMatchBadge ?? formatNewMatchLabel(0), parts.totalMatches].filter(
    (value): value is string => value !== null,
  );

  return segments.join(" · ");
}

export type CheckedSearchResultsSummary =
  | { kind: "count"; message: string }
  | {
      kind: "empty";
      variant: "checked-no-total";
      headline: string;
      detail: string;
      tip: string;
    }
  | {
      kind: "notice";
      variant: "checked-no-new";
      headline: string;
      detail: string;
    };

export function buildCheckedSearchSummary(
  savedSearchTitleValue: string,
  query: string,
  resultCount: number,
  newMatchCount: number,
  companyScope: string,
): CheckedSearchResultsSummary {
  if (resultCount === 0) {
    return {
      kind: "empty",
      variant: "checked-no-total",
      headline: "No roles match this saved search.",
      detail: `"${savedSearchTitleValue}" — "${query}" across ${companyScope}.`,
      tip: "This check was saved. Try broadening the query or adjusting company filters.",
    };
  }

  if (newMatchCount === 0) {
    const resultLabel = resultCount === 1 ? "role" : "roles";
    return {
      kind: "notice",
      variant: "checked-no-new",
      headline: "No new matches since your last check.",
      detail: `${resultCount} ${resultLabel} still match "${query}" across ${companyScope}.`,
    };
  }

  const newMatchPhrase =
    newMatchCount === 1 ? "1 new match" : `${newMatchCount} new matches`;
  const resultLabel = resultCount === 1 ? "role" : "roles";

  return {
    kind: "count",
    message: `${newMatchPhrase} for "${savedSearchTitleValue}" — ${resultCount} matching ${resultLabel} across ${companyScope}.`,
  };
}
