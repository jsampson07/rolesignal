import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SavedSearch, SavedSearchCheckStatus } from "../../types/saved-search.js";
import type { CompanyResponse } from "../../types/search.js";
import {
  buildCheckedSearchSummary,
  buildSavedSearchEditPatch,
  canSaveSavedSearchEdit,
  formatLastCheckedLabel,
  formatNewMatchLabel,
  formatSavedSearchCheckStatus,
  formatTotalMatchLabel,
  getSavedSearchCheckStatusParts,
  hasUnseenSavedSearchAlerts,
  intersectNewMatchJobIds,
  isSavedSearchCheckCriteriaStale,
  resolveSavedSearchCheckTimestamp,
  savedSearchCheckStatusFromManualRun,
  savedSearchCriteriaMatch,
  savedSearchMatchesFormState,
  savedSearchNameChanged,
  savedSearchScopeLabel,
  savedSearchTitle,
  SAVED_SEARCH_CRITERIA_STALE_NOTE,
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

const baseCheckStatus: SavedSearchCheckStatus = {
  kind: "summary",
  lastCheckedAt: "2026-06-08T10:00:01.000Z",
  matchCount: 12,
  latestRunCriteria: {
    query: "entry level software engineer",
    companySlugs: [],
  },
  latestRunId: "run_1",
  criteriaStale: false,
  unseenNewMatchCount: 3,
};

const baseSavedSearch: SavedSearch = {
  id: "saved_search_1",
  name: null,
  query: "entry level software engineer",
  companySlugs: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  checkStatus: baseCheckStatus,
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
  });

  describe("savedSearchCriteriaMatch", () => {
    it("matches when query and company slugs align", () => {
      expect(
        savedSearchCriteriaMatch(
          { query: "software engineer", companySlugs: ["acme"] },
          { query: "software engineer", companySlugs: ["acme"] },
        ),
      ).toBe(true);
    });
  });

  describe("buildSavedSearchEditPatch", () => {
    it("returns no_changes when nothing changed", () => {
      expect(
        buildSavedSearchEditPatch(baseSavedSearch, {
          name: "",
          query: "entry level software engineer",
          companySlugs: [],
        }),
      ).toEqual({ kind: "no_changes" });
    });
  });

  describe("resolveSavedSearchCheckTimestamp", () => {
    it("prefers finishedAt when present", () => {
      expect(
        resolveSavedSearchCheckTimestamp({
          startedAt: "2026-06-08T10:00:00.000Z",
          finishedAt: "2026-06-08T10:00:01.000Z",
        }),
      ).toBe("2026-06-08T10:00:01.000Z");
    });
  });

  describe("savedSearchCheckStatusFromManualRun", () => {
    it("returns acknowledged summary status with zero unseen alerts", () => {
      expect(
        savedSearchCheckStatusFromManualRun({
          id: "run_1",
          savedSearchId: "saved_search_1",
          query: "entry level software engineer",
          companySlugs: [],
          status: "success",
          startedAt: "2026-06-08T10:00:00.000Z",
          finishedAt: "2026-06-08T10:00:01.000Z",
          matchCount: 12,
          newMatchCount: 3,
        }),
      ).toMatchObject({
        kind: "summary",
        unseenNewMatchCount: 0,
        latestRunId: "run_1",
        criteriaStale: false,
      });
    });
  });

  describe("isSavedSearchCheckCriteriaStale", () => {
    it("returns true when check status is stale", () => {
      expect(
        isSavedSearchCheckCriteriaStale({
          ...baseCheckStatus,
          criteriaStale: true,
        }),
      ).toBe(true);
    });
  });

  describe("hasUnseenSavedSearchAlerts", () => {
    it("returns true when unseen alerts are present", () => {
      expect(hasUnseenSavedSearchAlerts(baseCheckStatus)).toBe(true);
    });

    it("returns false when unseen count is zero", () => {
      expect(
        hasUnseenSavedSearchAlerts({
          ...baseCheckStatus,
          unseenNewMatchCount: 0,
        }),
      ).toBe(false);
    });
  });

  describe("intersectNewMatchJobIds", () => {
    it("returns only new-match job IDs that appear in live results", () => {
      expect(
        intersectNewMatchJobIds(
          [
            {
              jobId: "job_1",
              rank: 1,
              score: 90,
              isNewMatch: true,
              matchedSignals: [],
              penalties: [],
            },
            {
              jobId: "job_2",
              rank: 2,
              score: 80,
              isNewMatch: true,
              matchedSignals: [],
              penalties: [],
            },
            {
              jobId: "job_3",
              rank: 3,
              score: 70,
              isNewMatch: false,
              matchedSignals: [],
              penalties: [],
            },
          ],
          new Set(["job_1", "job_3"]),
        ),
      ).toEqual(new Set(["job_1"]));
    });
  });

  describe("getSavedSearchCheckStatusParts", () => {
    useFixedStatusReferenceNow();

    it("returns never checked copy", () => {
      expect(
        getSavedSearchCheckStatusParts({
          kind: "never_checked",
          unseenNewMatchCount: 0,
          latestRunId: null,
        }),
      ).toEqual({
        lastChecked: "Never checked",
        unseenAlertBadge: null,
        totalMatches: null,
        criteriaFreshnessNote: null,
        unavailable: false,
        hasUnseenAlert: false,
      });
    });

    it("shows unseen alert badge from unseenNewMatchCount", () => {
      expect(getSavedSearchCheckStatusParts(baseCheckStatus)).toEqual({
        lastChecked: "Last checked today",
        unseenAlertBadge: "3 new matches",
        totalMatches: "12 matches total",
        criteriaFreshnessNote: null,
        unavailable: false,
        hasUnseenAlert: true,
      });
    });

    it("omits unseen alert badge when unseen count is zero", () => {
      expect(
        getSavedSearchCheckStatusParts({
          ...baseCheckStatus,
          unseenNewMatchCount: 0,
        }),
      ).toMatchObject({
        unseenAlertBadge: null,
        hasUnseenAlert: false,
      });
    });

    it("shows a stale criteria note instead of unseen alerts", () => {
      expect(
        getSavedSearchCheckStatusParts({
          ...baseCheckStatus,
          criteriaStale: true,
          unseenNewMatchCount: 3,
        }),
      ).toEqual({
        lastChecked: null,
        unseenAlertBadge: null,
        totalMatches: null,
        criteriaFreshnessNote: SAVED_SEARCH_CRITERIA_STALE_NOTE,
        unavailable: false,
        hasUnseenAlert: false,
      });
    });
  });

  describe("formatSavedSearchCheckStatus", () => {
    useFixedStatusReferenceNow();

    it("combines last checked, unseen alert, and total copy", () => {
      expect(formatSavedSearchCheckStatus(baseCheckStatus)).toBe(
        "Last checked today · 3 new matches · 12 matches total",
      );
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
  });
});
