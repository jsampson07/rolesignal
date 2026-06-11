import type {
  SavedSearch,
  SavedSearchCheckStatus,
  SavedSearchMatchSummary,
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
  right: SavedSearchRunCriteria,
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

export const NEVER_CHECKED_STATUS: SavedSearchCheckStatus = {
  kind: "never_checked",
  unseenNewMatchCount: 0,
  latestRunId: null,
};

export function resolveSavedSearchCheckTimestamp(
  run: Pick<SavedSearchRunSummary, "finishedAt" | "startedAt">,
): string {
  return run.finishedAt ?? run.startedAt;
}

export function savedSearchCheckStatusFromManualRun(
  run: SavedSearchRunSummary,
): SavedSearchCheckStatus {
  return {
    kind: "summary",
    lastCheckedAt: resolveSavedSearchCheckTimestamp(run),
    matchCount: run.matchCount,
    latestRunCriteria: {
      query: run.query,
      companySlugs: run.companySlugs,
    },
    latestRunId: run.id,
    criteriaStale: false,
    unseenNewMatchCount: 0,
    latestRunNewMatchCount: run.newMatchCount,
    cardNewMatchCount: 0,
  };
}

export function isSavedSearchCheckCriteriaStale(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
): boolean {
  return status?.kind === "summary" && status.criteriaStale;
}

export function hasUnseenSavedSearchAlerts(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
): boolean {
  return status?.kind === "summary" && !status.criteriaStale && status.unseenNewMatchCount > 0;
}

export function intersectNewMatchJobIds(
  runMatches: SavedSearchMatchSummary[],
  liveResultJobIds: ReadonlySet<string>,
): Set<string> {
  return new Set(
    runMatches
      .filter((match) => match.isNewMatch && liveResultJobIds.has(match.jobId))
      .map((match) => match.jobId),
  );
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

export function formatNewMatchesFoundLabel(newMatchCount: number): string {
  if (newMatchCount === 1) {
    return "New match found";
  }

  return `${newMatchCount} new matches found`;
}

export type SavedSearchCardMatchDisplay =
  | { kind: "none" }
  | { kind: "prominent"; label: string }
  | { kind: "manual_dot"; label: string };

export type SavedSearchCardMatchDisplayInput = {
  savedSearchId: string;
  activeManualCheckSavedSearchId?: string | null;
  manualCheckNewMatchCount?: number;
};

export function hasPendingCardNewMatches(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
): boolean {
  return status?.kind === "summary" && !status.criteriaStale && status.cardNewMatchCount > 0;
}

export function shouldHighlightLatestRunNewMatches(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
): boolean {
  return hasPendingCardNewMatches(status);
}

export function getSavedSearchCardMatchDisplay(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
  input: SavedSearchCardMatchDisplayInput,
): SavedSearchCardMatchDisplay {
  if (status === undefined || status.kind === "never_checked" || status.kind === "unavailable") {
    return { kind: "none" };
  }

  if (status.criteriaStale) {
    return { kind: "none" };
  }

  const isManualCheckSession =
    input.activeManualCheckSavedSearchId === input.savedSearchId &&
    (input.manualCheckNewMatchCount ?? 0) > 0;

  if (isManualCheckSession) {
    return {
      kind: "manual_dot",
      label: formatNewMatchLabel(input.manualCheckNewMatchCount ?? 0),
    };
  }

  if (status.cardNewMatchCount > 0) {
    return {
      kind: "prominent",
      label: formatNewMatchesFoundLabel(status.cardNewMatchCount),
    };
  }

  return { kind: "none" };
}

export function formatTotalMatchLabel(matchCount: number): string {
  return matchCount === 1 ? "1 match total" : `${matchCount} matches total`;
}

export type SavedSearchCheckStatusParts = {
  lastChecked: string | null;
  unseenAlertBadge: string | null;
  totalMatches: string | null;
  criteriaFreshnessNote: string | null;
  unavailable: boolean;
  hasUnseenAlert: boolean;
};

export const SAVED_SEARCH_CRITERIA_STALE_NOTE = "Updated since last check";

export function getSavedSearchCheckStatusParts(
  status: SavedSearchCheckStatus | { kind: "unavailable" } | undefined,
): SavedSearchCheckStatusParts {
  if (status === undefined) {
    return {
      lastChecked: null,
      unseenAlertBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: false,
      hasUnseenAlert: false,
    };
  }

  if (status.kind === "never_checked") {
    return {
      lastChecked: "Never checked",
      unseenAlertBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: false,
      hasUnseenAlert: false,
    };
  }

  if (status.kind === "unavailable") {
    return {
      lastChecked: "Check status unavailable",
      unseenAlertBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: null,
      unavailable: true,
      hasUnseenAlert: false,
    };
  }

  if (status.criteriaStale) {
    return {
      lastChecked: null,
      unseenAlertBadge: null,
      totalMatches: null,
      criteriaFreshnessNote: SAVED_SEARCH_CRITERIA_STALE_NOTE,
      unavailable: false,
      hasUnseenAlert: false,
    };
  }

  const hasUnseenAlert = status.unseenNewMatchCount > 0;

  return {
    lastChecked: formatLastCheckedLabel(status.lastCheckedAt),
    unseenAlertBadge: hasUnseenAlert
      ? formatNewMatchLabel(status.unseenNewMatchCount)
      : null,
    totalMatches: formatTotalMatchLabel(status.matchCount),
    criteriaFreshnessNote: null,
    unavailable: false,
    hasUnseenAlert,
  };
}

export function formatSavedSearchCheckStatus(
  status: SavedSearchCheckStatus | { kind: "unavailable" },
): string | null {
  const parts = getSavedSearchCheckStatusParts(status);
  if (parts.unavailable) {
    return parts.lastChecked;
  }

  if (parts.lastChecked === "Never checked") {
    return parts.lastChecked;
  }

  const segments = [
    parts.lastChecked,
    parts.unseenAlertBadge ?? formatNewMatchLabel(0),
    parts.totalMatches,
  ].filter((value): value is string => value !== null);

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
