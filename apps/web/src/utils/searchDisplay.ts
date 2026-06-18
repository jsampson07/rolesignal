export const EXAMPLE_SEARCH_QUERIES = [
  "entry level software engineer",
  "new grad software engineer",
] as const;

export type SearchResultsSummary =
  | { kind: "count"; message: string }
  | {
      kind: "fallback";
      headline: string;
      detail: string;
      resultMessage: string;
    }
  | {
      kind: "empty";
      variant: "normal";
      headline: string;
      detail: string;
      tip: string;
    };

type MatchGroupingInput = {
  fallbackActivated: boolean;
  fallbackReason: string | null;
  fallbackDetail: string | null;
};

export function buildSearchSummary(
  query: string,
  resultCount: number,
  companyScope: string,
  matchGrouping?: MatchGroupingInput,
): SearchResultsSummary {
  if (resultCount === 0) {
    const tip =
      companyScope === "all companies"
        ? "Try broadening your query or using different role wording."
        : "Try removing company filters or broadening your query.";

    const fallbackAttempted =
      matchGrouping?.fallbackActivated === true ||
      (matchGrouping?.fallbackReason !== null && matchGrouping?.fallbackReason !== undefined);

    return {
      kind: "empty",
      variant: "normal",
      headline: "No roles matched your search.",
      detail: fallbackAttempted
        ? `"${query}" across ${companyScope}. We also looked for related roles and found none.`
        : `"${query}" across ${companyScope}.`,
      tip,
    };
  }

  const resultLabel = resultCount === 1 ? "result" : "results";
  const resultMessage = `${resultCount} ${resultLabel} for "${query}" across ${companyScope}.`;

  if (
    matchGrouping?.fallbackActivated &&
    matchGrouping.fallbackReason &&
    matchGrouping.fallbackDetail
  ) {
    return {
      kind: "fallback",
      headline: matchGrouping.fallbackReason,
      detail: matchGrouping.fallbackDetail,
      resultMessage,
    };
  }

  return {
    kind: "count",
    message: resultMessage,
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
