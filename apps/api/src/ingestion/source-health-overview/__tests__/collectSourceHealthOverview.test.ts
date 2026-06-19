import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../../../repositories/ingestion-metrics.repository.js", () => ({
  ingestionMetricsRepository: {
    listCompanySourcesForMetrics: vi.fn(),
    groupSuccessfulIngestionRunsBySourceSince: vi.fn(),
    groupFailedIngestionRunsBySourceSince: vi.fn(),
    groupOpenJobsBySourceId: vi.fn(),
    groupConnectorErrorsBySourceSince: vi.fn(),
    groupIngestionRunsByStatusSince: vi.fn(),
    countOpenJobs: vi.fn(),
    countConnectorErrorsSince: vi.fn(),
  },
}));

vi.mock("../../../repositories/ingestion-run.repository.js", () => ({
  ingestionRunRepository: {
    getLatestRunsByCompanySourceIds: vi.fn(),
    getLatestFailedRunsByCompanySourceIds: vi.fn(),
  },
}));

import { ingestionMetricsRepository } from "../../../repositories/ingestion-metrics.repository.js";
import { ingestionRunRepository } from "../../../repositories/ingestion-run.repository.js";
import { collectSourceHealthOverview } from "../collectSourceHealthOverview.js";

const now = new Date("2026-06-18T12:00:00.000Z");
const staleThresholdMs = 7_200_000;

describe("collectSourceHealthOverview", () => {
  beforeEach(() => {
    vi.mocked(ingestionMetricsRepository.listCompanySourcesForMetrics).mockReset();
    vi.mocked(ingestionMetricsRepository.groupSuccessfulIngestionRunsBySourceSince).mockReset();
    vi.mocked(ingestionMetricsRepository.groupFailedIngestionRunsBySourceSince).mockReset();
    vi.mocked(ingestionMetricsRepository.groupOpenJobsBySourceId).mockReset();
    vi.mocked(ingestionMetricsRepository.groupConnectorErrorsBySourceSince).mockReset();
    vi.mocked(ingestionMetricsRepository.groupIngestionRunsByStatusSince).mockReset();
    vi.mocked(ingestionMetricsRepository.countOpenJobs).mockReset();
    vi.mocked(ingestionMetricsRepository.countConnectorErrorsSince).mockReset();
    vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockReset();
    vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockReset();
  });

  it("builds summary, provider rollups, and per-source attention metadata", async () => {
    vi.mocked(ingestionMetricsRepository.listCompanySourcesForMetrics).mockResolvedValue([
      {
        id: "src_healthy",
        companyId: "company_1",
        provider: "ashby",
        externalId: "orb",
        displayName: "Orb board",
        enabled: true,
        lastSuccessfulRunAt: new Date("2026-06-18T11:00:00.000Z"),
        company: { name: "Orb", slug: "orb" },
      },
      {
        id: "src_stale",
        companyId: "company_2",
        provider: "greenhouse",
        externalId: "acme",
        displayName: null,
        enabled: true,
        lastSuccessfulRunAt: new Date("2026-06-18T00:00:00.000Z"),
        company: { name: "Acme", slug: "acme" },
      },
      {
        id: "src_disabled",
        companyId: "company_3",
        provider: "lever",
        externalId: "legacy",
        displayName: null,
        enabled: false,
        lastSuccessfulRunAt: null,
        company: { name: "Legacy", slug: "legacy" },
      },
    ]);
    vi.mocked(ingestionMetricsRepository.groupSuccessfulIngestionRunsBySourceSince).mockResolvedValue([
      { companySourceId: "src_healthy", count: 2 },
      { companySourceId: "src_stale", count: 1 },
    ]);
    vi.mocked(ingestionMetricsRepository.groupFailedIngestionRunsBySourceSince).mockResolvedValue([
      { companySourceId: "src_stale", count: 1 },
    ]);
    vi.mocked(ingestionMetricsRepository.groupOpenJobsBySourceId).mockResolvedValue([
      { companySourceId: "src_healthy", count: 42 },
      { companySourceId: "src_stale", count: 7 },
    ]);
    vi.mocked(ingestionMetricsRepository.groupConnectorErrorsBySourceSince).mockResolvedValue([
      { companySourceId: "src_healthy", count: 1 },
    ]);
    vi.mocked(ingestionMetricsRepository.groupIngestionRunsByStatusSince).mockResolvedValue([
      { status: "success", count: 9 },
      { status: "failed", count: 1 },
    ]);
    vi.mocked(ingestionMetricsRepository.countOpenJobs).mockResolvedValue(49);
    vi.mocked(ingestionMetricsRepository.countConnectorErrorsSince).mockResolvedValue(1);
    vi.mocked(ingestionRunRepository.getLatestRunsByCompanySourceIds).mockResolvedValue(
      new Map([
        [
          "src_healthy",
          {
            companySourceId: "src_healthy",
            status: "success",
            startedAt: new Date("2026-06-18T11:00:00.000Z"),
            finishedAt: new Date("2026-06-18T11:05:00.000Z"),
            errorMessage: null,
          },
        ],
        [
          "src_stale",
          {
            companySourceId: "src_stale",
            status: "success",
            startedAt: new Date("2026-06-18T00:00:00.000Z"),
            finishedAt: new Date("2026-06-18T00:05:00.000Z"),
            errorMessage: null,
          },
        ],
      ]),
    );
    vi.mocked(ingestionRunRepository.getLatestFailedRunsByCompanySourceIds).mockResolvedValue(
      new Map([
        [
          "src_stale",
          {
            companySourceId: "src_stale",
            status: "failed",
            startedAt: new Date("2026-06-17T20:00:00.000Z"),
            finishedAt: new Date("2026-06-17T20:01:00.000Z"),
            errorMessage: "HTTP 503",
          },
        ],
      ]),
    );

    const overview = await collectSourceHealthOverview({
      now,
      staleThresholdMs,
      recentWindowHours: 168,
    });

    expect(overview.summary).toMatchObject({
      totalSources: 3,
      enabledSources: 2,
      disabledSources: 1,
      needsAttentionCount: 2,
      recentConnectorErrors: 1,
      totalOpenJobs: 49,
      recentIngestionSuccessRate: 0.9,
      healthByStatus: {
        healthy: 1,
        stale: 1,
        disabled: 1,
        never_run: 0,
        running: 0,
        failing: 0,
      },
    });

    expect(overview.providers).toEqual([
      {
        provider: "ashby",
        sourceCount: 1,
        healthByStatus: {
          healthy: 1,
          stale: 0,
          disabled: 0,
          never_run: 0,
          running: 0,
          failing: 0,
        },
        needsAttentionCount: 1,
        openJobCount: 42,
        recentConnectorErrors: 1,
      },
      {
        provider: "greenhouse",
        sourceCount: 1,
        healthByStatus: {
          healthy: 0,
          stale: 1,
          disabled: 0,
          never_run: 0,
          running: 0,
          failing: 0,
        },
        needsAttentionCount: 1,
        openJobCount: 7,
        recentConnectorErrors: 0,
      },
      {
        provider: "lever",
        sourceCount: 1,
        healthByStatus: {
          healthy: 0,
          stale: 0,
          disabled: 1,
          never_run: 0,
          running: 0,
          failing: 0,
        },
        needsAttentionCount: 0,
        openJobCount: 0,
        recentConnectorErrors: 0,
      },
    ]);

    const healthy = overview.sources.find((source) => source.id === "src_healthy");
    const stale = overview.sources.find((source) => source.id === "src_stale");
    const disabled = overview.sources.find((source) => source.id === "src_disabled");

    expect(healthy).toMatchObject({
      healthStatus: "healthy",
      openJobCount: 42,
      recentConnectorErrors: 1,
      needsAttention: true,
      attentionSeverity: "critical",
      attentionReasons: ["recent_connector_errors"],
    });
    expect(stale).toMatchObject({
      healthStatus: "stale",
      openJobCount: 7,
      needsAttention: true,
      attentionSeverity: "warning",
      attentionReasons: ["stale", "recent_run_failures"],
    });
    expect(disabled).toMatchObject({
      healthStatus: "disabled",
      needsAttention: false,
      attentionSeverity: null,
      attentionReasons: [],
    });
  });
});
