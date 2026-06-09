import type {
  SavedSearch,
  SavedSearchCheckStatusState,
  SavedSearchCheckSummary,
  SavedSearchRunSummary,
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

export function formatSavedSearchCheckStatus(status: SavedSearchCheckStatusState): string | null {
  if (status.kind === "never_checked") {
    return "Never checked";
  }

  if (status.kind === "unavailable") {
    return "Check status unavailable";
  }

  const parts = [
    formatLastCheckedLabel(status.summary.lastCheckedAt),
    formatNewMatchLabel(status.summary.newMatchCount),
    formatTotalMatchLabel(status.summary.matchCount),
  ];

  return parts.join(" · ");
}

export function buildCheckedSearchSummary(
  savedSearchTitleValue: string,
  query: string,
  resultCount: number,
  newMatchCount: number,
  companyScope: string,
): string {
  const newMatchPhrase =
    newMatchCount === 1 ? "1 new match" : `${newMatchCount} new matches`;

  if (resultCount === 0) {
    return `Checked "${savedSearchTitleValue}": No matches found for "${query}" across ${companyScope}.`;
  }

  if (newMatchCount === 0) {
    const resultLabel = resultCount === 1 ? "result" : "results";
    return `Checked "${savedSearchTitleValue}": No new matches. Showing ${resultCount} ${resultLabel} for "${query}" across ${companyScope}.`;
  }

  const resultLabel = resultCount === 1 ? "result" : "results";
  return `Checked "${savedSearchTitleValue}": ${newMatchPhrase}, ${resultCount} ${resultLabel} total for "${query}" across ${companyScope}.`;
}
