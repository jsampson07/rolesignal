import { describe, expect, it } from "vitest";

import type { SavedSearch } from "../../types/saved-search.js";
import {
  formatNotificationBadgeCount,
  formatNotificationBellLabel,
  getSavedSearchesWithUnseenAlerts,
  sumUnseenNewMatchCount,
} from "../savedSearchAlerts.js";

const baseSavedSearch = (overrides?: Partial<SavedSearch>): SavedSearch => ({
  id: "saved_search_1",
  name: null,
  query: "entry level software engineer",
  companySlugs: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  checkStatus: {
    kind: "never_checked",
    unseenNewMatchCount: 0,
    latestRunId: null,
  },
  ...overrides,
});

const unseenStatus = {
  kind: "summary" as const,
  lastCheckedAt: "2026-06-08T10:00:01.000Z",
  matchCount: 12,
  latestRunCriteria: {
    query: "entry level software engineer",
    companySlugs: [] as string[],
  },
  latestRunId: "run_1",
  criteriaStale: false,
  unseenNewMatchCount: 3,
  latestRunNewMatchCount: 3,
  cardNewMatchCount: 3,
};

describe("savedSearchAlerts", () => {
  describe("sumUnseenNewMatchCount", () => {
    it("returns zero when there are no unseen alerts", () => {
      expect(sumUnseenNewMatchCount([baseSavedSearch()])).toBe(0);
    });

    it("sums unseen counts across saved searches", () => {
      expect(
        sumUnseenNewMatchCount([
          baseSavedSearch({
            id: "saved_search_1",
            checkStatus: { ...unseenStatus, unseenNewMatchCount: 2 },
          }),
          baseSavedSearch({
            id: "saved_search_2",
            checkStatus: { ...unseenStatus, unseenNewMatchCount: 3 },
          }),
        ]),
      ).toBe(5);
    });

    it("ignores stale criteria alerts", () => {
      expect(
        sumUnseenNewMatchCount([
          baseSavedSearch({
            checkStatus: {
              ...unseenStatus,
              criteriaStale: true,
              unseenNewMatchCount: 4,
              latestRunNewMatchCount: 0,
            },
          }),
        ]),
      ).toBe(0);
    });

    it("ignores acknowledged alerts even when cardNewMatchCount remains", () => {
      expect(
        sumUnseenNewMatchCount([
          baseSavedSearch({
            checkStatus: {
              ...unseenStatus,
              unseenNewMatchCount: 0,
              latestRunNewMatchCount: 4,
              cardNewMatchCount: 4,
            },
          }),
        ]),
      ).toBe(0);
    });
  });

  describe("getSavedSearchesWithUnseenAlerts", () => {
    it("returns only saved searches with unseen alerts", () => {
      const withAlerts = baseSavedSearch({
        id: "saved_search_1",
        checkStatus: unseenStatus,
      });
      const withoutAlerts = baseSavedSearch({ id: "saved_search_2" });

      expect(getSavedSearchesWithUnseenAlerts([withAlerts, withoutAlerts])).toEqual([withAlerts]);
    });
  });

  describe("formatNotificationBadgeCount", () => {
    it("returns null for zero", () => {
      expect(formatNotificationBadgeCount(0)).toBeNull();
    });

    it("returns the count as a string", () => {
      expect(formatNotificationBadgeCount(5)).toBe("5");
    });

    it("caps large counts at 99+", () => {
      expect(formatNotificationBadgeCount(100)).toBe("99+");
    });
  });

  describe("formatNotificationBellLabel", () => {
    it("returns a neutral label when there are no unseen alerts", () => {
      expect(formatNotificationBellLabel(0)).toBe("New match alerts");
    });

    it("returns singular copy for one unseen alert", () => {
      expect(formatNotificationBellLabel(1)).toBe("New match alerts, 1 unseen");
    });

    it("returns capped copy for large counts", () => {
      expect(formatNotificationBellLabel(120)).toBe("New match alerts, 99+ unseen");
    });
  });
});
