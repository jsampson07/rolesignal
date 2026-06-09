export const EXAMPLE_SEARCH_QUERIES = [
  "entry level software engineer",
  "new grad software engineer",
] as const;

export type SearchResultsSummary =
  | { kind: "count"; message: string }
  | {
      kind: "empty";
      variant: "normal";
      headline: string;
      detail: string;
      tip: string;
    };

export function buildSearchSummary(
  query: string,
  resultCount: number,
  companyScope: string,
): SearchResultsSummary {
  if (resultCount === 0) {
    const tip =
      companyScope === "all companies"
        ? "Try broadening your query or using different role wording."
        : "Try removing company filters or broadening your query.";

    return {
      kind: "empty",
      variant: "normal",
      headline: "No roles matched your search.",
      detail: `"${query}" across ${companyScope}.`,
      tip,
    };
  }

  const resultLabel = resultCount === 1 ? "result" : "results";
  return {
    kind: "count",
    message: `${resultCount} ${resultLabel} for "${query}" across ${companyScope}.`,
  };
}

export function buildCheckSuccessMessage(newMatchCount: number, matchCount: number): string {
  if (matchCount === 0) {
    return "Check saved. No roles currently match this search.";
  }

  if (newMatchCount === 0) {
    return "Check saved. No new matches since your last check.";
  }

  return newMatchCount === 1 ? "Check saved. 1 new match found." : `Check saved. ${newMatchCount} new matches found.`;
}
