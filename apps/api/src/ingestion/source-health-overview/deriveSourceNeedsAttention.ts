import type { SourceHealthStatus } from "../../types/source-health.types.js";
import type {
  SourceAttentionReason,
  SourceAttentionSeverity,
  SourceNeedsAttentionResult,
} from "./sourceHealthOverview.types.js";

const CRITICAL_REASONS = new Set<SourceAttentionReason>([
  "failing",
  "never_run",
  "recent_connector_errors",
]);

const WARNING_REASONS = new Set<SourceAttentionReason>([
  "stale",
  "recent_run_failures",
]);

function resolveAttentionSeverity(
  reasons: SourceAttentionReason[],
): SourceAttentionSeverity {
  if (reasons.some((reason) => CRITICAL_REASONS.has(reason))) {
    return "critical";
  }

  if (reasons.some((reason) => WARNING_REASONS.has(reason))) {
    return "warning";
  }

  return "warning";
}

export function deriveSourceNeedsAttention(input: {
  enabled: boolean;
  healthStatus: SourceHealthStatus;
  recentFailedRuns: number;
  recentConnectorErrors: number;
}): SourceNeedsAttentionResult {
  if (!input.enabled || input.healthStatus === "disabled") {
    return {
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    };
  }

  const attentionReasons: SourceAttentionReason[] = [];

  if (input.healthStatus === "failing") {
    attentionReasons.push("failing");
  }

  if (input.healthStatus === "never_run") {
    attentionReasons.push("never_run");
  }

  if (input.healthStatus === "stale") {
    attentionReasons.push("stale");
  }

  if (input.recentConnectorErrors > 0) {
    attentionReasons.push("recent_connector_errors");
  }

  if (input.recentFailedRuns > 0 && input.healthStatus !== "failing") {
    attentionReasons.push("recent_run_failures");
  }

  if (attentionReasons.length === 0) {
    return {
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    };
  }

  return {
    needsAttention: true,
    attentionReasons,
    attentionSeverity: resolveAttentionSeverity(attentionReasons),
  };
}

export const SOURCE_ATTENTION_SEVERITY_RANK: Record<SourceAttentionSeverity, number> = {
  critical: 0,
  warning: 1,
};

export const SOURCE_HEALTH_STATUS_SORT_RANK: Record<SourceHealthStatus, number> = {
  failing: 0,
  never_run: 1,
  stale: 2,
  running: 3,
  healthy: 4,
  disabled: 5,
};
