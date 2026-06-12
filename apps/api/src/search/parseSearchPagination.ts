export const DEFAULT_SEARCH_LIMIT = 25;
export const MAX_SEARCH_LIMIT = 100;

export type ParsedSearchPagination = {
  limit: number;
  offset: number;
};

export class SearchPaginationParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SearchPaginationParseError";
  }
}

function parseNonNegativeIntegerParam(
  value: unknown,
  paramName: string,
  defaultValue: number,
): number {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new SearchPaginationParseError(`${paramName} must be a non-negative integer`);
  }

  return Number(value);
}

function parsePositiveIntegerParam(
  value: unknown,
  paramName: string,
  defaultValue: number,
): number {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new SearchPaginationParseError(`${paramName} must be a positive integer`);
  }

  const parsed = Number(value);
  if (parsed <= 0) {
    throw new SearchPaginationParseError(`${paramName} must be a positive integer`);
  }

  return parsed;
}

export function parseSearchPagination(query: {
  limit?: unknown;
  offset?: unknown;
}): ParsedSearchPagination {
  const offset = parseNonNegativeIntegerParam(query.offset, "offset", 0);
  const limit = parsePositiveIntegerParam(query.limit, "limit", DEFAULT_SEARCH_LIMIT);

  if (limit > MAX_SEARCH_LIMIT) {
    throw new SearchPaginationParseError(`limit must be at most ${MAX_SEARCH_LIMIT}`);
  }

  return { limit, offset };
}
