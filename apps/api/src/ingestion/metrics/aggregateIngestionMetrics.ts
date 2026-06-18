import type { SourceHealthStatus } from "../../types/source-health.types.js";
import { isFailedStatus, isSuccessStatus } from "../../services/source-health.service.js";
import type {
  CountByProvider,
  CountByStatus,
  DurationMsStats,
  SourceHealthRollup,
} from "./ingestionMetricsTypes.js";

export function recordsToCountMap<T extends string>(
  rows: Array<{ key: T; count: number }>,
): Record<T, number> {
  const map = {} as Record<T, number>;
  for (const row of rows) {
    map[row.key] = row.count;
  }
  return map;
}

export function groupCountsToSortedEntries(
  counts: CountByProvider | CountByStatus,
): Array<{ key: string; count: number }> {
  return Object.entries(counts)
    .map(([key, count]) => ({ key, count }))
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key));
}

export function sumCounts(counts: CountByStatus | CountByProvider): number {
  return Object.values(counts).reduce((total, count) => total + count, 0);
}

export function computeSuccessRate(byStatus: CountByStatus): number | null {
  let successes = 0;
  let failures = 0;

  for (const [status, count] of Object.entries(byStatus)) {
    if (isSuccessStatus(status)) {
      successes += count;
    } else if (isFailedStatus(status)) {
      failures += count;
    }
  }

  const denominator = successes + failures;
  if (denominator === 0) {
    return null;
  }

  return successes / denominator;
}

export function computeConversionRate(input: {
  converted: number;
  pending: number;
  failed: number;
  rejected: number;
}): number | null {
  const denominator =
    input.converted + input.pending + input.failed + input.rejected;
  if (denominator === 0) {
    return null;
  }

  return input.converted / denominator;
}

export function computeDurationMsStats(
  durationsMs: number[],
): DurationMsStats {
  if (durationsMs.length === 0) {
    return {
      min: null,
      avg: null,
      max: null,
      sampleCount: 0,
    };
  }

  let min = durationsMs[0]!;
  let max = durationsMs[0]!;
  let sum = 0;

  for (const duration of durationsMs) {
    min = Math.min(min, duration);
    max = Math.max(max, duration);
    sum += duration;
  }

  return {
    min,
    max,
    avg: sum / durationsMs.length,
    sampleCount: durationsMs.length,
  };
}

export function computeRunDurationMs(input: {
  startedAt: Date;
  finishedAt: Date | null;
}): number | null {
  if (input.finishedAt === null) {
    return null;
  }

  const duration = input.finishedAt.getTime() - input.startedAt.getTime();
  return duration >= 0 ? duration : null;
}

export function createEmptySourceHealthRollup(): SourceHealthRollup {
  return {
    disabled: 0,
    never_run: 0,
    running: 0,
    failing: 0,
    stale: 0,
    healthy: 0,
  };
}

export function rollupSourceHealthStatuses(
  statuses: SourceHealthStatus[],
): SourceHealthRollup {
  const rollup = createEmptySourceHealthRollup();
  for (const status of statuses) {
    rollup[status] += 1;
  }
  return rollup;
}

export function bucketMissingRunCount(missingRunCount: number): string {
  if (missingRunCount >= 3) {
    return "3+";
  }

  return String(missingRunCount);
}

export function aggregateMissingRunCountDistribution(
  rows: Array<{ missingRunCount: number; count: number }>,
): Record<string, number> {
  const distribution: Record<string, number> = {
    "0": 0,
    "1": 0,
    "2": 0,
    "3+": 0,
  };

  for (const row of rows) {
    const bucket = bucketMissingRunCount(row.missingRunCount);
    distribution[bucket] = (distribution[bucket] ?? 0) + row.count;
  }

  return distribution;
}

export function aggregateJobsByProvider(input: {
  jobsBySourceId: Array<{ companySourceId: string; count: number }>;
  providerBySourceId: Map<string, string>;
}): CountByProvider {
  const byProvider: CountByProvider = {};

  for (const row of input.jobsBySourceId) {
    const provider = input.providerBySourceId.get(row.companySourceId);
    if (provider === undefined) {
      continue;
    }

    byProvider[provider] = (byProvider[provider] ?? 0) + row.count;
  }

  return byProvider;
}

export function aggregateConnectorErrorsByProvider(input: {
  errorsByRunId: Array<{ ingestionRunId: string; count: number }>;
  providerByRunId: Map<string, string>;
}): Array<{ provider: string; count: number }> {
  const byProvider: CountByProvider = {};

  for (const row of input.errorsByRunId) {
    const provider = input.providerByRunId.get(row.ingestionRunId);
    if (provider === undefined) {
      continue;
    }

    byProvider[provider] = (byProvider[provider] ?? 0) + row.count;
  }

  return groupCountsToSortedEntries(byProvider).map(({ key, count }) => ({
    provider: key,
    count,
  }));
}

export function toIsoOrNull(value: Date | null | undefined): string | null {
  return value === null || value === undefined ? null : value.toISOString();
}
