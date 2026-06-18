import { ingestionRunRepository } from "../../repositories/ingestion-run.repository.js";
import { ingestionMetricsRepository } from "../../repositories/ingestion-metrics.repository.js";
import {
  deriveSourceHealthForSource,
  resolveStaleThresholdMs,
  sanitizeFailureMessage,
} from "../../services/source-health.service.js";
import {
  DISCOVERED_SOURCE_STATUS_CONVERTED,
  DISCOVERED_SOURCE_STATUS_FAILED,
  DISCOVERED_SOURCE_STATUS_PENDING,
  DISCOVERED_SOURCE_STATUS_REJECTED,
} from "../../types/discovered-company-source-status.js";
import type { SourceHealthStatus } from "../../types/source-health.types.js";
import {
  aggregateConnectorErrorsByProvider,
  aggregateJobsByProvider,
  aggregateMissingRunCountDistribution,
  computeConversionRate,
  computeDurationMsStats,
  computeRunDurationMs,
  computeSuccessRate,
  rollupSourceHealthStatuses,
  toIsoOrNull,
} from "./aggregateIngestionMetrics.js";
import type {
  CountByProvider,
  CountByStatus,
  IngestionMetricsReport,
  RunIngestionMetricsReportOptions,
  TopFailingSourceEntry,
} from "./ingestionMetricsTypes.js";
import { INGESTION_METRICS_REPORT_SCHEMA_VERSION } from "./ingestionMetricsTypes.js";

function statusRowsToMap(rows: Array<{ status: string; count: number }>): CountByStatus {
  return rows.reduce<CountByStatus>((map, row) => {
    map[row.status] = row.count;
    return map;
  }, {});
}

function providerRowsToMap(rows: Array<{ provider: string; count: number }>): CountByProvider {
  return rows.reduce<CountByProvider>((map, row) => {
    map[row.provider] = row.count;
    return map;
  }, {});
}

function computeFreshSourceCount(input: {
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  staleThresholdMs: number;
  now: Date;
}): boolean {
  if (!input.enabled || input.lastSuccessfulRunAt === null) {
    return false;
  }

  const staleAfter = new Date(
    input.lastSuccessfulRunAt.getTime() + input.staleThresholdMs,
  );
  return input.now.getTime() <= staleAfter.getTime();
}

async function buildTopFailingSources(input: {
  failedBySource: Array<{ companySourceId: string; count: number }>;
  limit: number;
  sourcesById: Map<
    string,
    {
      companyName: string;
      companySlug: string;
      provider: string;
      externalId: string;
    }
  >;
  since: Date;
}): Promise<TopFailingSourceEntry[]> {
  const topRows = input.failedBySource.slice(0, input.limit);

  if (topRows.length === 0) {
    return [];
  }

  const sourceIds = topRows.map((row) => row.companySourceId);
  const latestFailures =
    await ingestionMetricsRepository.getLatestFailedRunBySourceIds(
      sourceIds,
      input.since,
    );
  const latestFailureBySourceId = new Map(
    latestFailures.map((row) => [row.companySourceId, row]),
  );

  const entries: TopFailingSourceEntry[] = [];

  for (const row of topRows) {
    const source = input.sourcesById.get(row.companySourceId);
    if (source === undefined) {
      continue;
    }

    const latestFailure = latestFailureBySourceId.get(row.companySourceId);

    entries.push({
      companySourceId: row.companySourceId,
      companyName: source.companyName,
      companySlug: source.companySlug,
      provider: source.provider,
      externalId: source.externalId,
      failedRunsInWindow: row.count,
      lastFailureAt: toIsoOrNull(latestFailure?.lastFailureAt ?? null),
      lastFailureMessage: sanitizeFailureMessage(
        latestFailure?.lastFailureMessage ?? null,
      ),
    });
  }

  return entries;
}

export async function collectIngestionMetricsReport(
  options: RunIngestionMetricsReportOptions,
): Promise<IngestionMetricsReport> {
  const now = options.now ?? new Date();
  const staleThresholdMs = options.staleThresholdMs ?? resolveStaleThresholdMs();
  const recentWindowMs = options.recentWindowHours * 60 * 60 * 1000;
  const since = new Date(now.getTime() - recentWindowMs);

  const [
    companies,
    companiesWithEnabledSource,
    companiesWithOpenJob,
    companySources,
    enabledSources,
    disabledSources,
    sourcesByProviderRows,
    allSources,
    ingestionRuns,
    ingestionRunsByStatusRows,
    recentIngestionRuns,
    recentIngestionRunsByStatusRows,
    ingestionRunDurations,
    ingestionRunJobCounters,
    recentIngestionRunJobCounters,
    connectorErrors,
    recentConnectorErrors,
    connectorErrorsByCodeRows,
    connectorErrorsByRunRows,
    connectorErrorsRetryable,
    jobs,
    openJobs,
    closedJobs,
    reopenedJobs,
    jobsWithoutSource,
    jobsBySourceRows,
    jobTimestamps,
    missingRunCountRows,
    rawJobPosts,
    rawJobPostsByProviderRows,
    discoveredSources,
    discoveredByStatusRows,
    discoveredByProviderRows,
    convertedDiscoveredSources,
    sourceDiscoveryRuns,
    sourceDiscoveryRunsByStatusRows,
    sourceDiscoveryRunDurations,
    sourceDiscoveryRunCounters,
    recentSuccessBySourceRows,
    recentFailureBySourceRows,
  ] = await Promise.all([
    ingestionMetricsRepository.countCompanies(),
    ingestionMetricsRepository.countCompaniesWithEnabledSource(),
    ingestionMetricsRepository.countCompaniesWithOpenJob(),
    ingestionMetricsRepository.countCompanySources(),
    ingestionMetricsRepository.countEnabledCompanySources(),
    ingestionMetricsRepository.countDisabledCompanySources(),
    ingestionMetricsRepository.groupCompanySourcesByProvider(),
    ingestionMetricsRepository.listCompanySourcesForMetrics(),
    ingestionMetricsRepository.countIngestionRuns(),
    ingestionMetricsRepository.groupIngestionRunsByStatus(),
    ingestionMetricsRepository.countIngestionRunsSince(since),
    ingestionMetricsRepository.groupIngestionRunsByStatusSince(since),
    ingestionMetricsRepository.listIngestionRunDurations(),
    ingestionMetricsRepository.sumIngestionRunJobCounters(),
    ingestionMetricsRepository.sumIngestionRunJobCountersSince(since),
    ingestionMetricsRepository.countConnectorErrors(),
    ingestionMetricsRepository.countConnectorErrorsSince(since),
    ingestionMetricsRepository.groupConnectorErrorsByCode(),
    ingestionMetricsRepository.groupConnectorErrorsByRunId(),
    ingestionMetricsRepository.countConnectorErrorsByRetryable(),
    ingestionMetricsRepository.countJobs(),
    ingestionMetricsRepository.countOpenJobs(),
    ingestionMetricsRepository.countClosedJobs(),
    ingestionMetricsRepository.countReopenedJobs(),
    ingestionMetricsRepository.countJobsWithoutSource(),
    ingestionMetricsRepository.groupJobsBySourceId(),
    ingestionMetricsRepository.aggregateJobTimestamps(),
    ingestionMetricsRepository.groupOpenJobsByMissingRunCount(),
    ingestionMetricsRepository.countRawJobPosts(),
    ingestionMetricsRepository.groupRawJobPostsByProvider(),
    ingestionMetricsRepository.countDiscoveredCompanySources(),
    ingestionMetricsRepository.groupDiscoveredCompanySourcesByStatus(),
    ingestionMetricsRepository.groupDiscoveredCompanySourcesByProvider(),
    ingestionMetricsRepository.countConvertedDiscoveredCompanySources(),
    ingestionMetricsRepository.countSourceDiscoveryRuns(),
    ingestionMetricsRepository.groupSourceDiscoveryRunsByStatus(),
    ingestionMetricsRepository.listSourceDiscoveryRunDurations(),
    ingestionMetricsRepository.sumSourceDiscoveryRunCounters(),
    ingestionMetricsRepository.groupSuccessfulIngestionRunsBySourceSince(since),
    ingestionMetricsRepository.groupFailedIngestionRunsBySourceSince(since),
  ]);

  const sourceIds = allSources.map((source) => source.id);
  const [latestRuns, latestFailedRuns] = await Promise.all([
    ingestionRunRepository.getLatestRunsByCompanySourceIds(sourceIds),
    ingestionRunRepository.getLatestFailedRunsByCompanySourceIds(sourceIds),
  ]);

  const sourceHealthStatuses: SourceHealthStatus[] = [];
  let neverRun = 0;
  let fresh = 0;
  let stale = 0;
  let failing = 0;

  const sourcesById = new Map<
    string,
    {
      companyName: string;
      companySlug: string;
      provider: string;
      externalId: string;
    }
  >();

  for (const source of allSources) {
    sourcesById.set(source.id, {
      companyName: source.company.name,
      companySlug: source.company.slug,
      provider: source.provider,
      externalId: source.externalId,
    });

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

    sourceHealthStatuses.push(health.healthStatus);

    if (health.healthStatus === "never_run") {
      neverRun += 1;
    }
    if (health.healthStatus === "stale") {
      stale += 1;
    }
    if (health.healthStatus === "failing") {
      failing += 1;
    }
    if (
      computeFreshSourceCount({
        enabled: source.enabled,
        lastSuccessfulRunAt: source.lastSuccessfulRunAt,
        staleThresholdMs,
        now,
      })
    ) {
      fresh += 1;
    }
  }

  const providerBySourceId = new Map(
    allSources.map((source) => [source.id, source.provider]),
  );

  const runIds = connectorErrorsByRunRows.map((row) => row.ingestionRunId);
  const runProviders =
    await ingestionMetricsRepository.listIngestionRunProvidersByIds(runIds);
  const providerByRunId = new Map(
    runProviders.map((row) => [row.id, row.provider]),
  );

  const ingestionRunsByStatus = statusRowsToMap(ingestionRunsByStatusRows);
  const recentIngestionRunsByStatus = statusRowsToMap(recentIngestionRunsByStatusRows);
  const discoveredByStatus = statusRowsToMap(discoveredByStatusRows);

  const topFailingSources = await buildTopFailingSources({
    failedBySource: recentFailureBySourceRows,
    limit: options.topFailingSourcesLimit,
    sourcesById,
    since,
  });

  const runDurationValues = ingestionRunDurations
    .map((row) => computeRunDurationMs(row))
    .filter((duration): duration is number => duration !== null);

  const discoveryDurationValues = sourceDiscoveryRunDurations
    .map((row) => {
      if (row.startedAt === null || row.finishedAt === null) {
        return null;
      }

      return computeRunDurationMs({
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
      });
    })
    .filter((duration): duration is number => duration !== null);

  return {
    schemaVersion: INGESTION_METRICS_REPORT_SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    options: {
      recentWindowHours: options.recentWindowHours,
      staleThresholdMs,
      topFailingSourcesLimit: options.topFailingSourcesLimit,
    },
    summary: {
      companies,
      companiesWithEnabledSource,
      companiesWithOpenJob,
      companySources,
      enabledSources,
      disabledSources,
      openJobs,
      closedJobs,
      rawJobPosts,
      ingestionRuns,
      connectorErrors,
      discoveredSources,
    },
    companies: {
      total: companies,
      withEnabledSource: companiesWithEnabledSource,
      withOpenJob: companiesWithOpenJob,
    },
    sources: {
      total: companySources,
      enabled: enabledSources,
      disabled: disabledSources,
      byProvider: providerRowsToMap(sourcesByProviderRows),
      healthByStatus: rollupSourceHealthStatuses(sourceHealthStatuses),
      neverRun,
      fresh,
      withRecentSuccess: recentSuccessBySourceRows.length,
      withRecentFailure: recentFailureBySourceRows.length,
      stale,
      failing,
    },
    ingestionRuns: {
      total: ingestionRuns,
      byStatus: ingestionRunsByStatus,
      recentWindow: {
        since: since.toISOString(),
        total: recentIngestionRuns,
        byStatus: recentIngestionRunsByStatus,
        successRate: computeSuccessRate(recentIngestionRunsByStatus),
      },
      durationMs: computeDurationMsStats(runDurationValues),
      jobCounters: {
        totalFetched: ingestionRunJobCounters.jobsFetched,
        totalCreated: ingestionRunJobCounters.jobsCreated,
        totalUpdated: ingestionRunJobCounters.jobsUpdated,
        totalClosed: ingestionRunJobCounters.jobsClosed,
        recentWindow: {
          fetched: recentIngestionRunJobCounters.jobsFetched,
          created: recentIngestionRunJobCounters.jobsCreated,
          updated: recentIngestionRunJobCounters.jobsUpdated,
          closed: recentIngestionRunJobCounters.jobsClosed,
        },
      },
    },
    connectorErrors: {
      total: connectorErrors,
      recentWindowTotal: recentConnectorErrors,
      byCode: connectorErrorsByCodeRows.map((row) => ({
        code: row.code,
        count: row.count,
      })),
      byProvider: aggregateConnectorErrorsByProvider({
        errorsByRunId: connectorErrorsByRunRows,
        providerByRunId,
      }),
      retryableCount: connectorErrorsRetryable.retryableCount,
      nonRetryableCount: connectorErrorsRetryable.nonRetryableCount,
    },
    jobs: {
      total: jobs,
      open: openJobs,
      closed: closedJobs,
      reopened: reopenedJobs,
      withoutSource: jobsWithoutSource,
      byProvider: aggregateJobsByProvider({
        jobsBySourceId: jobsBySourceRows,
        providerBySourceId,
      }),
      firstSeenAt: {
        min: toIsoOrNull(jobTimestamps.firstSeenMin),
        max: toIsoOrNull(jobTimestamps.firstSeenMax),
      },
      lastSeenAt: {
        min: toIsoOrNull(jobTimestamps.lastSeenMin),
        max: toIsoOrNull(jobTimestamps.lastSeenMax),
      },
      missingRunCountDistribution: aggregateMissingRunCountDistribution(
        missingRunCountRows,
      ),
    },
    rawJobPosts: {
      total: rawJobPosts,
      byProvider: providerRowsToMap(rawJobPostsByProviderRows),
    },
    sourceDiscovery: {
      candidates: {
        total: discoveredSources,
        byStatus: discoveredByStatus,
        byProvider: providerRowsToMap(discoveredByProviderRows),
        converted: convertedDiscoveredSources,
        conversionRate: computeConversionRate({
          converted: discoveredByStatus[DISCOVERED_SOURCE_STATUS_CONVERTED] ?? 0,
          pending: discoveredByStatus[DISCOVERED_SOURCE_STATUS_PENDING] ?? 0,
          failed: discoveredByStatus[DISCOVERED_SOURCE_STATUS_FAILED] ?? 0,
          rejected: discoveredByStatus[DISCOVERED_SOURCE_STATUS_REJECTED] ?? 0,
        }),
      },
      runs: {
        total: sourceDiscoveryRuns,
        byStatus: statusRowsToMap(sourceDiscoveryRunsByStatusRows),
        durationMs: computeDurationMsStats(discoveryDurationValues),
        counters: sourceDiscoveryRunCounters,
      },
    },
    topFailingSources,
  };
}

export async function runIngestionMetricsReport(
  options: RunIngestionMetricsReportOptions,
): Promise<IngestionMetricsReport> {
  return collectIngestionMetricsReport(options);
}
