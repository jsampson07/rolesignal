import type { SavedSearch } from "../types/saved-search.js";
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
