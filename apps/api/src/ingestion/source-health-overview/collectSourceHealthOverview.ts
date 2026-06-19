import type { SourceHealthStatus } from "../../types/source-health.types.js";
import { ingestionRunRepository } from "../../repositories/ingestion-run.repository.js";
import { ingestionMetricsRepository } from "../../repositories/ingestion-metrics.repository.js";
import {
  deriveSourceHealthForSource,
  resolveStaleThresholdMs,
} from "../../services/source-health.service.js";
import {
  computeSuccessRate,
  createEmptySourceHealthRollup,
  rollupSourceHealthStatuses,
  toIsoOrNull,
} from "../metrics/aggregateIngestionMetrics.js";
import { deriveSourceNeedsAttention } from "./deriveSourceNeedsAttention.js";
import type {
  CollectSourceHealthOverviewOptions,
  SourceHealthOverview,
  SourceHealthProviderRollup,
} from "./sourceHealthOverview.types.js";
import { DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS } from "./sourceHealthOverview.types.js";

function countRowsToMap(
  rows: Array<{ companySourceId: string; count: number }>,
): Map<string, number> {
  return new Map(rows.map((row) => [row.companySourceId, row.count]));
}

function buildProviderRollups(
  sources: SourceHealthOverview["sources"],
): SourceHealthProviderRollup[] {
  const byProvider = new Map<string, SourceHealthProviderRollup>();

  for (const source of sources) {
    const existing = byProvider.get(source.provider) ?? {
      provider: source.provider,
      sourceCount: 0,
      healthByStatus: createEmptySourceHealthRollup(),
      needsAttentionCount: 0,
      openJobCount: 0,
      recentConnectorErrors: 0,
    };

    existing.sourceCount += 1;
    existing.healthByStatus[source.healthStatus] += 1;
    existing.openJobCount += source.openJobCount;
    existing.recentConnectorErrors += source.recentConnectorErrors;

    if (source.needsAttention) {
      existing.needsAttentionCount += 1;
    }

    byProvider.set(source.provider, existing);
  }

  return [...byProvider.values()].sort(
    (left, right) =>
      right.sourceCount - left.sourceCount || left.provider.localeCompare(right.provider),
  );
}

export async function collectSourceHealthOverview(
  options: CollectSourceHealthOverviewOptions = {},
): Promise<SourceHealthOverview> {
  const now = options.now ?? new Date();
  const recentWindowHours =
    options.recentWindowHours ?? DEFAULT_SOURCE_HEALTH_RECENT_WINDOW_HOURS;
  const staleThresholdMs = options.staleThresholdMs ?? resolveStaleThresholdMs();
  const recentWindowMs = recentWindowHours * 60 * 60 * 1000;
  const since = new Date(now.getTime() - recentWindowMs);

  const [
    allSources,
    recentSuccessBySourceRows,
    recentFailureBySourceRows,
    openJobsBySourceRows,
    connectorErrorsBySourceRows,
    recentIngestionRunsByStatusRows,
    totalOpenJobs,
    recentConnectorErrors,
  ] = await Promise.all([
    ingestionMetricsRepository.listCompanySourcesForMetrics(),
    ingestionMetricsRepository.groupSuccessfulIngestionRunsBySourceSince(since),
    ingestionMetricsRepository.groupFailedIngestionRunsBySourceSince(since),
    ingestionMetricsRepository.groupOpenJobsBySourceId(),
    ingestionMetricsRepository.groupConnectorErrorsBySourceSince(since),
    ingestionMetricsRepository.groupIngestionRunsByStatusSince(since),
    ingestionMetricsRepository.countOpenJobs(),
    ingestionMetricsRepository.countConnectorErrorsSince(since),
  ]);

  const sourceIds = allSources.map((source) => source.id);
  const [latestRuns, latestFailedRuns] = await Promise.all([
    ingestionRunRepository.getLatestRunsByCompanySourceIds(sourceIds),
    ingestionRunRepository.getLatestFailedRunsByCompanySourceIds(sourceIds),
  ]);

  const recentSuccessBySourceId = countRowsToMap(recentSuccessBySourceRows);
  const recentFailureBySourceId = countRowsToMap(recentFailureBySourceRows);
  const openJobsBySourceId = countRowsToMap(openJobsBySourceRows);
  const connectorErrorsBySourceId = countRowsToMap(connectorErrorsBySourceRows);

  const healthStatuses: SourceHealthStatus[] = [];
  const sources: SourceHealthOverview["sources"] = [];

  for (const source of allSources) {
    const health = deriveSourceHealthForSource(
      {
        enabled: source.enabled,
        lastSuccessfulRunAt: source.lastSuccessfulRunAt,
      },
      {
        latestRun: latestRuns.get(source.id) ?? null,
        latestFailedRun: latestFailedRuns.get(source.id) ?? null,
      },
      { now, staleThresholdMs },
    );

    const recentSuccessfulRuns = recentSuccessBySourceId.get(source.id) ?? 0;
    const recentFailedRuns = recentFailureBySourceId.get(source.id) ?? 0;
    const recentConnectorErrorsForSource = connectorErrorsBySourceId.get(source.id) ?? 0;
    const attention = deriveSourceNeedsAttention({
      enabled: source.enabled,
      healthStatus: health.healthStatus,
      recentFailedRuns,
      recentConnectorErrors: recentConnectorErrorsForSource,
    });

    healthStatuses.push(health.healthStatus);

    sources.push({
      id: source.id,
      companyId: source.companyId,
      companyName: source.company.name,
      companySlug: source.company.slug,
      provider: source.provider,
      externalId: source.externalId,
      displayName: source.displayName,
      enabled: source.enabled,
      healthStatus: health.healthStatus,
      healthLabel: health.healthLabel,
      lastSuccessfulRunAt: toIsoOrNull(source.lastSuccessfulRunAt),
      lastRunAt: toIsoOrNull(health.lastRunAt),
      lastRunStatus: health.lastRunStatus,
      lastFailureAt: toIsoOrNull(health.lastFailureAt),
      lastFailureMessage: health.lastFailureMessage,
      isStale: health.isStale,
      staleAfter: toIsoOrNull(health.staleAfter),
      openJobCount: openJobsBySourceId.get(source.id) ?? 0,
      recentSuccessfulRuns,
      recentFailedRuns,
      recentConnectorErrors: recentConnectorErrorsForSource,
      needsAttention: attention.needsAttention,
      attentionReasons: attention.attentionReasons,
      attentionSeverity: attention.attentionSeverity,
    });
  }

  const enabledSources = sources.filter((source) => source.enabled).length;
  const needsAttentionCount = sources.filter((source) => source.needsAttention).length;
  const recentIngestionRunsByStatus = recentIngestionRunsByStatusRows.reduce<
    Record<string, number>
  >((map, row) => {
    map[row.status] = row.count;
    return map;
  }, {});

  return {
    generatedAt: now.toISOString(),
    options: {
      recentWindowHours,
      staleThresholdMs,
      recentWindowSince: since.toISOString(),
    },
    summary: {
      totalSources: sources.length,
      enabledSources,
      disabledSources: sources.length - enabledSources,
      healthByStatus: rollupSourceHealthStatuses(healthStatuses),
      needsAttentionCount,
      recentIngestionSuccessRate: computeSuccessRate(recentIngestionRunsByStatus),
      recentConnectorErrors,
      totalOpenJobs,
    },
    providers: buildProviderRollups(sources),
    sources,
  };
}
