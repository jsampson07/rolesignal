import type { SavedSearch } from "../types/saved-search.js";
import { hasUnseenSavedSearchAlerts } from "./savedSearchDisplay.js";

export const NOTIFICATION_BADGE_MAX = 99;

export function sumUnseenNewMatchCount(savedSearches: SavedSearch[]): number {
  return savedSearches.reduce((total, savedSearch) => {
    if (!hasUnseenSavedSearchAlerts(savedSearch.checkStatus)) {
      return total;
    }

    return total + savedSearch.checkStatus.unseenNewMatchCount;
  }, 0);
}

export function getSavedSearchesWithUnseenAlerts(savedSearches: SavedSearch[]): SavedSearch[] {
  return savedSearches.filter((savedSearch) =>
    hasUnseenSavedSearchAlerts(savedSearch.checkStatus),
  );
}

export function formatNotificationBadgeCount(count: number): string | null {
  if (count <= 0) {
    return null;
  }

  if (count > NOTIFICATION_BADGE_MAX) {
    return "99+";
  }

  return String(count);
}

export function formatNotificationBellLabel(count: number): string {
  if (count <= 0) {
    return "New match alerts";
  }

  if (count === 1) {
    return "New match alerts, 1 unseen";
  }

  if (count > NOTIFICATION_BADGE_MAX) {
    return "New match alerts, 99+ unseen";
  }

  return `New match alerts, ${count} unseen`;
}
