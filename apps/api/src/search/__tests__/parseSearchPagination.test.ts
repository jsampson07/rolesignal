import { describe, expect, it } from "vitest";

import {
  DEFAULT_SEARCH_LIMIT,
  MAX_SEARCH_LIMIT,
  parseSearchPagination,
  SearchPaginationParseError,
} from "../parseSearchPagination.js";

describe("parseSearchPagination", () => {
  it("defaults limit to 25 and offset to 0", () => {
    expect(parseSearchPagination({})).toEqual({
      limit: DEFAULT_SEARCH_LIMIT,
      offset: 0,
    });
  });

  it("parses valid limit and offset", () => {
    expect(parseSearchPagination({ limit: "50", offset: "25" })).toEqual({
      limit: 50,
      offset: 25,
    });
  });

  it("rejects non-numeric limit", () => {
    expect(() => parseSearchPagination({ limit: "abc" })).toThrow(SearchPaginationParseError);
    expect(() => parseSearchPagination({ limit: "abc" })).toThrow(/positive integer/);
  });

  it("rejects non-integer limit", () => {
    expect(() => parseSearchPagination({ limit: "10.5" })).toThrow(SearchPaginationParseError);
  });

  it("rejects non-positive limit", () => {
    expect(() => parseSearchPagination({ limit: "0" })).toThrow(/positive integer/);
  });

  it("rejects limit above the max", () => {
    expect(() => parseSearchPagination({ limit: String(MAX_SEARCH_LIMIT + 1) })).toThrow(
      SearchPaginationParseError,
    );
    expect(() => parseSearchPagination({ limit: String(MAX_SEARCH_LIMIT + 1) })).toThrow(
      /at most 100/,
    );
  });

  it("accepts limit at the max", () => {
    expect(parseSearchPagination({ limit: String(MAX_SEARCH_LIMIT) })).toEqual({
      limit: MAX_SEARCH_LIMIT,
      offset: 0,
    });
  });

  it("rejects non-numeric offset", () => {
    expect(() => parseSearchPagination({ offset: "abc" })).toThrow(SearchPaginationParseError);
    expect(() => parseSearchPagination({ offset: "abc" })).toThrow(/non-negative integer/);
  });

  it("rejects non-integer offset", () => {
    expect(() => parseSearchPagination({ offset: "1.5" })).toThrow(SearchPaginationParseError);
  });

  it("accepts zero offset", () => {
    expect(parseSearchPagination({ offset: "0" })).toEqual({
      limit: DEFAULT_SEARCH_LIMIT,
      offset: 0,
    });
  });
});
