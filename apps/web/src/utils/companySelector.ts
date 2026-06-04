import type { CompanyResponse } from "../types/search.js";

function normalizeForMatch(value: string): string {
  return value.trim().toLowerCase();
}

export function companyMatchesQuery(company: CompanyResponse, query: string): boolean {
  const normalizedQuery = normalizeForMatch(query);

  if (normalizedQuery.length === 0) {
    return true;
  }

  return (
    normalizeForMatch(company.name).includes(normalizedQuery) ||
    normalizeForMatch(company.slug).includes(normalizedQuery)
  );
}

export function filterCompaniesForSelector(
  companies: CompanyResponse[],
  query: string,
  selectedSlugs: string[],
): CompanyResponse[] {
  const selected = new Set(selectedSlugs);

  return companies.filter(
    (company) => !selected.has(company.slug) && companyMatchesQuery(company, query),
  );
}

export function companyNameForSlug(
  companies: CompanyResponse[],
  slug: string,
): string {
  return companies.find((company) => company.slug === slug)?.name ?? slug;
}
