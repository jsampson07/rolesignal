import {
  collectSourceHealthOverview,
  DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS,
  type CollectSourceHealthOverviewOptions,
  type SourceHealthOverview,
} from "../ingestion/source-health-overview/index.js";

export function parseSourceHealthRecentWindowHours(
  query: unknown,
): number | "invalid" {
  if (typeof query !== "object" || query === null) {
    return DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS;
  }

  const raw = (query as { recentHours?: unknown }).recentHours;
  if (raw === undefined) {
    return DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS;
  }

  if (typeof raw !== "string") {
    return "invalid";
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return "invalid";
  }

  return parsed;
}

export const sourceHealthOverviewService = {
  getSourceHealthOverview(
    options?: CollectSourceHealthOverviewOptions,
  ): Promise<SourceHealthOverview> {
    return collectSourceHealthOverview(options);
  },
};
