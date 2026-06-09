import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SavedSearch, SavedSearchRunSummary } from "../../types/saved-search.js";
import type { CompanyResponse } from "../../types/search.js";
import {
  buildCheckedSearchSummary,
  formatLastCheckedLabel,
  formatNewMatchLabel,
  formatSavedSearchCheckStatus,
  formatTotalMatchLabel,
  getSavedSearchCheckStatusParts,
  resolveSavedSearchCheckTimestamp,
  savedSearchCheckSummaryFromLatestRun,
  savedSearchMatchesFormState,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../savedSearchDisplay.js";

const companies: CompanyResponse[] = [
  {
    id: "company_1",
    name: "Acme Corp",
    slug: "acme",
    websiteUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "company_2",
    name: "Globex",
    slug: "globex",
    websiteUrl: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const baseSavedSearch: SavedSearch = {
  id: "saved_search_1",
  name: null,
  query: "entry level software engineer",
  companySlugs: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const baseRun: SavedSearchRunSummary = {
  id: "run_1",
  savedSearchId: "saved_search_1",
  query: "entry level software engineer",
  companySlugs: [],
  status: "success",
  startedAt: "2026-06-08T10:00:00.000Z",
  finishedAt: "2026-06-08T10:00:01.000Z",
  matchCount: 12,
  newMatchCount: 3,
};

const statusReferenceNow = new Date("2026-06-08T12:00:00.000Z");

function useFixedStatusReferenceNow(): void {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(statusReferenceNow);
  });

  afterEach(() => {
    vi.useRealTimers();
  });
}

describe("savedSearchDisplay", () => {
  describe("savedSearchTitle", () => {
    it("uses the saved name when present", () => {
      expect(savedSearchTitle({ ...baseSavedSearch, name: "Entry SWE" })).toBe("Entry SWE");
    });

    it("falls back to the query when name is null", () => {
      expect(savedSearchTitle(baseSavedSearch)).toBe("entry level software engineer");
    });
  });

  describe("savedSearchScopeLabel", () => {
    it("returns all companies for an empty slug list", () => {
      expect(savedSearchScopeLabel([], companies)).toBe("all companies");
    });

    it("formats one known company slug", () => {
      expect(savedSearchScopeLabel(["acme"], companies)).toBe("Acme Corp");
    });

    it("falls back to the slug when the company is unknown", () => {
      expect(savedSearchScopeLabel(["missing-co"], companies)).toBe("missing-co");
    });

    it("formats two company names", () => {
      expect(savedSearchScopeLabel(["acme", "globex"], companies)).toBe("Acme Corp and Globex");
    });
  });

  describe("savedSearchMatchesFormState", () => {
    it("matches when query and slugs align", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: ["acme"] },
          "software engineer",
          ["acme"],
        ),
      ).toBe(true);
    });

    it("does not match when the query differs", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: [] },
          "data engineer",
          [],
        ),
      ).toBe(false);
    });

    it("does not match when company slugs differ", () => {
      expect(
        savedSearchMatchesFormState(
          { query: "software engineer", companySlugs: ["acme"] },
          "software engineer",
          [],
        ),
      ).toBe(false);
    });
  });

  describe("resolveSavedSearchCheckTimestamp", () => {
    it("prefers finishedAt when present", () => {
      expect(resolveSavedSearchCheckTimestamp(baseRun)).toBe("2026-06-08T10:00:01.000Z");
    });

    it("falls back to startedAt when finishedAt is null", () => {
      expect(
        resolveSavedSearchCheckTimestamp({
          ...baseRun,
          finishedAt: null,
        }),
      ).toBe("2026-06-08T10:00:00.000Z");
    });
  });

  describe("savedSearchCheckSummaryFromLatestRun", () => {
    it("returns null when there is no latest run", () => {
      expect(savedSearchCheckSummaryFromLatestRun(undefined)).toBeNull();
    });

    it("maps the latest run into a check summary", () => {
      expect(savedSearchCheckSummaryFromLatestRun(baseRun)).toEqual({
        lastCheckedAt: "2026-06-08T10:00:01.000Z",
        newMatchCount: 3,
        matchCount: 12,
      });
    });
  });

  describe("formatLastCheckedLabel", () => {
    it("returns Never checked for a null timestamp", () => {
      expect(formatLastCheckedLabel(null)).toBe("Never checked");
    });

    it("returns Last checked today for the same local day", () => {
      expect(
        formatLastCheckedLabel("2026-06-08T23:00:00.000Z", new Date("2026-06-08T12:00:00.000Z")),
      ).toBe("Last checked today");
    });

    it("returns a short date for an earlier day", () => {
      expect(
        formatLastCheckedLabel("2026-06-07T12:00:00.000Z", new Date("2026-06-08T12:00:00.000Z")),
      ).toBe("Last checked Jun 7");
    });
  });

  describe("formatNewMatchLabel", () => {
    it("returns No new matches for zero", () => {
      expect(formatNewMatchLabel(0)).toBe("No new matches");
    });

    it("returns singular copy for one match", () => {
      expect(formatNewMatchLabel(1)).toBe("1 new match");
    });

    it("returns plural copy for multiple matches", () => {
      expect(formatNewMatchLabel(3)).toBe("3 new matches");
    });
  });

  describe("formatTotalMatchLabel", () => {
    it("returns singular copy for one match", () => {
      expect(formatTotalMatchLabel(1)).toBe("1 match total");
    });

    it("returns plural copy for multiple matches", () => {
      expect(formatTotalMatchLabel(12)).toBe("12 matches total");
    });
  });

  describe("getSavedSearchCheckStatusParts", () => {
    useFixedStatusReferenceNow();

    it("returns never checked copy", () => {
      expect(getSavedSearchCheckStatusParts({ kind: "never_checked" })).toEqual({
        lastChecked: "Never checked",
        newMatchBadge: null,
        totalMatches: null,
        unavailable: false,
      });
    });

    it("returns unavailable copy", () => {
      expect(getSavedSearchCheckStatusParts({ kind: "unavailable" })).toEqual({
        lastChecked: "Check status unavailable",
        newMatchBadge: null,
        totalMatches: null,
        unavailable: true,
      });
    });

    it("splits summary into scannable parts", () => {
      expect(
        getSavedSearchCheckStatusParts({
          kind: "summary",
          summary: {
            lastCheckedAt: "2026-06-08T10:00:01.000Z",
            newMatchCount: 3,
            matchCount: 12,
          },
        }),
      ).toEqual({
        lastChecked: "Last checked today",
        newMatchBadge: "3 new matches",
        totalMatches: "12 matches total",
        unavailable: false,
      });
    });

    it("omits the new-match badge when there are no new matches", () => {
      expect(
        getSavedSearchCheckStatusParts({
          kind: "summary",
          summary: {
            lastCheckedAt: "2026-06-08T10:00:01.000Z",
            newMatchCount: 0,
            matchCount: 4,
          },
        }),
      ).toEqual({
        lastChecked: "Last checked today",
        newMatchBadge: null,
        totalMatches: "4 matches total",
        unavailable: false,
      });
    });
  });

  describe("formatSavedSearchCheckStatus", () => {
    useFixedStatusReferenceNow();

    it("returns Never checked when there is no run", () => {
      expect(formatSavedSearchCheckStatus({ kind: "never_checked" })).toBe("Never checked");
    });

    it("returns unavailable copy when status could not be loaded", () => {
      expect(formatSavedSearchCheckStatus({ kind: "unavailable" })).toBe(
        "Check status unavailable",
      );
    });

    it("combines last checked, new match, and total copy", () => {
      expect(
        formatSavedSearchCheckStatus({
          kind: "summary",
          summary: {
            lastCheckedAt: "2026-06-08T10:00:01.000Z",
            newMatchCount: 3,
            matchCount: 12,
          },
        }),
      ).toBe("Last checked today · 3 new matches · 12 matches total");
    });
  });

  describe("buildCheckedSearchSummary", () => {
    it("describes a checked search with new matches", () => {
      expect(
        buildCheckedSearchSummary("Entry SWE", "software engineer", 12, 3, "Acme Corp"),
      ).toEqual({
        kind: "count",
        message:
          '3 new matches for "Entry SWE" — 12 matching roles across Acme Corp.',
      });
    });

    it("describes a checked search with no new matches", () => {
      expect(
        buildCheckedSearchSummary("Entry SWE", "software engineer", 4, 0, "all companies"),
      ).toEqual({
        kind: "notice",
        variant: "checked-no-new",
        headline: "No new matches since your last check.",
        detail: '4 roles still match "software engineer" across all companies.',
      });
    });

    it("describes a checked search with no matches", () => {
      expect(
        buildCheckedSearchSummary("Entry SWE", "software engineer", 0, 0, "all companies"),
      ).toEqual({
        kind: "empty",
        variant: "checked-no-total",
        headline: "No roles match this saved search.",
        detail: '"Entry SWE" — "software engineer" across all companies.',
        tip: "This check was saved. Try broadening the query or adjusting company filters.",
      });
    });
  });
});
