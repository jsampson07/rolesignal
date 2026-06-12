import type { SourceHealthStatus } from "../types/company-source.js";

export function sourceHealthClassName(status: SourceHealthStatus): string {
  return `admin-source-health admin-source-health--${status}`;
}

export function sourceHealthListBadgeClassName(status: SourceHealthStatus): string {
  return `admin-source-list__badge admin-source-list__badge--health-${status}`;
}

export function formatSourceHealthStatusLabel(status: SourceHealthStatus): string {
  switch (status) {
    case "disabled":
      return "Disabled";
    case "never_run":
      return "Never ingested";
    case "running":
      return "Running";
    case "failing":
      return "Failing";
    case "stale":
      return "Stale";
    case "healthy":
      return "Healthy";
  }
}
