import { describe, expect, it } from "vitest";

import { buildSavedSearchCheckStatus } from "../saved-search-check-status.js";

const savedSearch = {
  query: "entry level software engineer",
  companySlugs: ["lumina-software"],
  lastAcknowledgedRunId: null as string | null,
};

const latestRun = {
  id: "run_1",
  query: "entry level software engineer",
  companySlugs: ["lumina-software"],
  status: "success",
  startedAt: new Date("2026-06-08T10:00:00.000Z"),
  finishedAt: new Date("2026-06-08T10:00:01.000Z"),
  matchCount: 12,
  newMatchCount: 3,
};

describe("buildSavedSearchCheckStatus", () => {
  it("returns never_checked when there is no latest run", () => {
    expect(buildSavedSearchCheckStatus(savedSearch, null)).toEqual({
      kind: "never_checked",
      unseenNewMatchCount: 0,
      latestRunId: null,
    });
  });

  it("returns unseen count when the latest run is unacknowledged", () => {
    expect(buildSavedSearchCheckStatus(savedSearch, latestRun)).toEqual({
      kind: "summary",
      lastCheckedAt: "2026-06-08T10:00:01.000Z",
      matchCount: 12,
      latestRunCriteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software"],
      },
      latestRunId: "run_1",
      criteriaStale: false,
      unseenNewMatchCount: 3,
    });
  });

  it("returns zero unseen count when the latest run is acknowledged", () => {
    expect(
      buildSavedSearchCheckStatus(
        { ...savedSearch, lastAcknowledgedRunId: "run_1" },
        latestRun,
      ),
    ).toMatchObject({
      kind: "summary",
      unseenNewMatchCount: 0,
    });
  });

  it("suppresses unseen alerts when criteria are stale", () => {
    expect(
      buildSavedSearchCheckStatus(
        { ...savedSearch, query: "backend engineer" },
        latestRun,
      ),
    ).toEqual({
      kind: "summary",
      lastCheckedAt: "2026-06-08T10:00:01.000Z",
      matchCount: 12,
      latestRunCriteria: {
        query: "entry level software engineer",
        companySlugs: ["lumina-software"],
      },
      latestRunId: "run_1",
      criteriaStale: true,
      unseenNewMatchCount: 0,
    });
  });

  it("returns zero unseen count when the latest run has no new matches", () => {
    expect(
      buildSavedSearchCheckStatus(savedSearch, {
        ...latestRun,
        newMatchCount: 0,
      }),
    ).toMatchObject({
      unseenNewMatchCount: 0,
    });
  });
});
