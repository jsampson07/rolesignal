import { describe, expect, it } from "vitest";

import { deriveSourceNeedsAttention } from "../deriveSourceNeedsAttention.js";

describe("deriveSourceNeedsAttention", () => {
  it("returns no attention for disabled sources", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: false,
        healthStatus: "disabled",
        recentFailedRuns: 3,
        recentConnectorErrors: 2,
      }),
    ).toEqual({
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    });
  });

  it("flags failing sources as critical", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "failing",
        recentFailedRuns: 1,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["failing"],
      attentionSeverity: "critical",
    });
  });

  it("flags never-run sources as critical", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "never_run",
        recentFailedRuns: 0,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["never_run"],
      attentionSeverity: "critical",
    });
  });

  it("flags stale sources as warning", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "stale",
        recentFailedRuns: 0,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["stale"],
      attentionSeverity: "warning",
    });
  });

  it("flags recent connector errors as critical even when health is healthy", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "healthy",
        recentFailedRuns: 0,
        recentConnectorErrors: 2,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["recent_connector_errors"],
      attentionSeverity: "critical",
    });
  });

  it("flags recent run failures as warning when the source is not currently failing", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "healthy",
        recentFailedRuns: 1,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["recent_run_failures"],
      attentionSeverity: "warning",
    });
  });

  it("does not add recent run failures when the source is already failing", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "failing",
        recentFailedRuns: 2,
        recentConnectorErrors: 0,
      }).attentionReasons,
    ).toEqual(["failing"]);
  });

  it("returns no attention for running sources without recent issues", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "running",
        recentFailedRuns: 0,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    });
  });

  it("returns no attention for healthy sources without recent issues", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "healthy",
        recentFailedRuns: 0,
        recentConnectorErrors: 0,
      }),
    ).toEqual({
      needsAttention: false,
      attentionReasons: [],
      attentionSeverity: null,
    });
  });

  it("prefers critical severity when both critical and warning reasons apply", () => {
    expect(
      deriveSourceNeedsAttention({
        enabled: true,
        healthStatus: "stale",
        recentFailedRuns: 1,
        recentConnectorErrors: 1,
      }),
    ).toEqual({
      needsAttention: true,
      attentionReasons: ["stale", "recent_connector_errors", "recent_run_failures"],
      attentionSeverity: "critical",
    });
  });
});
