import { prisma } from "../db/prisma.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN } from "../types/job-status.js";
import {
  DISCOVERED_SOURCE_STATUS_CONVERTED,
} from "../types/discovered-company-source-status.js";

export type ProviderCountRow = {
  provider: string;
  count: number;
};

export type StatusCountRow = {
  status: string;
  count: number;
};

export type JobCountBySourceRow = {
  companySourceId: string;
  count: number;
};

export type ConnectorErrorCountByRunRow = {
  ingestionRunId: string;
  count: number;
};

export type ConnectorErrorCountBySourceRow = {
  companySourceId: string;
  count: number;
};

export type ConnectorErrorCodeCountRow = {
  code: string;
  count: number;
};

export type FailedRunCountBySourceRow = {
  companySourceId: string;
  count: number;
};

export type MissingRunCountRow = {
  missingRunCount: number;
  count: number;
};

export type CompanySourceMetricsRow = {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  company: {
    name: string;
    slug: string;
  };
};

export type IngestionRunDurationRow = {
  startedAt: Date;
  finishedAt: Date | null;
};

export type IngestionRunJobCounterTotals = {
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
};

export type SourceDiscoveryRunDurationRow = {
  startedAt: Date | null;
  finishedAt: Date | null;
};

export type SourceDiscoveryRunCounterTotals = {
  companiesConsidered: number;
  companiesScanned: number;
  companiesFailed: number;
  companiesSkipped: number;
  candidatesCreated: number;
  candidatesUpdated: number;
  candidatesSkipped: number;
};

export type TopFailingSourceRawRow = {
  companySourceId: string;
  failedRunsInWindow: number;
  lastFailureAt: Date | null;
  lastFailureMessage: string | null;
};

function mapGroupByRows<T extends string>(
  rows: Array<{ [K in T]: string } & { _count: { _all: number } }>,
  keyField: T,
): StatusCountRow[] {
  return rows.map((row) => ({
    status: row[keyField],
    count: row._count._all,
  }));
}

function mapProviderGroupByRows(
  rows: Array<{ provider: string; _count: { _all: number } }>,
): ProviderCountRow[] {
  return rows.map((row) => ({
    provider: row.provider,
    count: row._count._all,
  }));
}

export const ingestionMetricsRepository = {
  countCompanies(): Promise<number> {
    return prisma.company.count();
  },

  countCompaniesWithEnabledSource(): Promise<number> {
    return prisma.company.count({
      where: {
        sources: {
          some: { enabled: true },
        },
      },
    });
  },

  countCompaniesWithOpenJob(): Promise<number> {
    return prisma.company.count({
      where: {
        jobs: {
          some: { status: JOB_STATUS_OPEN },
        },
      },
    });
  },

  countCompanySources(): Promise<number> {
    return prisma.companySource.count();
  },

  countEnabledCompanySources(): Promise<number> {
    return prisma.companySource.count({ where: { enabled: true } });
  },

  countDisabledCompanySources(): Promise<number> {
    return prisma.companySource.count({ where: { enabled: false } });
  },

  async groupCompanySourcesByProvider(): Promise<ProviderCountRow[]> {
    const rows = await prisma.companySource.groupBy({
      by: ["provider"],
      _count: { _all: true },
      orderBy: { provider: "asc" },
    });

    return mapProviderGroupByRows(rows);
  },

  listCompanySourcesForMetrics(): Promise<CompanySourceMetricsRow[]> {
    return prisma.companySource.findMany({
      select: {
        id: true,
        companyId: true,
        provider: true,
        externalId: true,
        displayName: true,
        enabled: true,
        lastSuccessfulRunAt: true,
        company: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: [{ company: { name: "asc" } }, { provider: "asc" }, { externalId: "asc" }],
    });
  },

  countIngestionRuns(): Promise<number> {
    return prisma.ingestionRun.count();
  },

  async groupIngestionRunsByStatus(): Promise<StatusCountRow[]> {
    const rows = await prisma.ingestionRun.groupBy({
      by: ["status"],
      _count: { _all: true },
      orderBy: { status: "asc" },
    });

    return mapGroupByRows(rows, "status");
  },

  async groupIngestionRunsByStatusSince(since: Date): Promise<StatusCountRow[]> {
    const rows = await prisma.ingestionRun.groupBy({
      by: ["status"],
      where: { startedAt: { gte: since } },
      _count: { _all: true },
      orderBy: { status: "asc" },
    });

    return mapGroupByRows(rows, "status");
  },

  countIngestionRunsSince(since: Date): Promise<number> {
    return prisma.ingestionRun.count({
      where: { startedAt: { gte: since } },
    });
  },

  listIngestionRunDurations(): Promise<IngestionRunDurationRow[]> {
    return prisma.ingestionRun.findMany({
      where: { finishedAt: { not: null } },
      select: {
        startedAt: true,
        finishedAt: true,
      },
    });
  },

  async sumIngestionRunJobCounters(): Promise<IngestionRunJobCounterTotals> {
    const aggregate = await prisma.ingestionRun.aggregate({
      _sum: {
        jobsFetched: true,
        jobsCreated: true,
        jobsUpdated: true,
        jobsClosed: true,
      },
    });

    return {
      jobsFetched: aggregate._sum.jobsFetched ?? 0,
      jobsCreated: aggregate._sum.jobsCreated ?? 0,
      jobsUpdated: aggregate._sum.jobsUpdated ?? 0,
      jobsClosed: aggregate._sum.jobsClosed ?? 0,
    };
  },

  async sumIngestionRunJobCountersSince(
    since: Date,
  ): Promise<IngestionRunJobCounterTotals> {
    const aggregate = await prisma.ingestionRun.aggregate({
      where: { startedAt: { gte: since } },
      _sum: {
        jobsFetched: true,
        jobsCreated: true,
        jobsUpdated: true,
        jobsClosed: true,
      },
    });

    return {
      jobsFetched: aggregate._sum.jobsFetched ?? 0,
      jobsCreated: aggregate._sum.jobsCreated ?? 0,
      jobsUpdated: aggregate._sum.jobsUpdated ?? 0,
      jobsClosed: aggregate._sum.jobsClosed ?? 0,
    };
  },

  countConnectorErrors(): Promise<number> {
    return prisma.connectorError.count();
  },

  countConnectorErrorsSince(since: Date): Promise<number> {
    return prisma.connectorError.count({
      where: { createdAt: { gte: since } },
    });
  },

  async groupConnectorErrorsByCode(): Promise<ConnectorErrorCodeCountRow[]> {
    const rows = await prisma.connectorError.groupBy({
      by: ["code"],
      _count: { _all: true },
    });

    return rows
      .map((row) => ({
        code: row.code,
        count: row._count?._all ?? 0,
      }))
      .sort((left, right) => right.count - left.count || left.code.localeCompare(right.code));
  },

  async groupConnectorErrorsByRunId(): Promise<ConnectorErrorCountByRunRow[]> {
    const rows = await prisma.connectorError.groupBy({
      by: ["ingestionRunId"],
      _count: { _all: true },
    });

    return rows.map((row) => ({
      ingestionRunId: row.ingestionRunId,
      count: row._count._all,
    }));
  },

  async countConnectorErrorsByRetryable(): Promise<{
    retryableCount: number;
    nonRetryableCount: number;
  }> {
    const [retryableCount, nonRetryableCount] = await Promise.all([
      prisma.connectorError.count({ where: { retryable: true } }),
      prisma.connectorError.count({ where: { retryable: false } }),
    ]);

    return { retryableCount, nonRetryableCount };
  },

  listIngestionRunProvidersByIds(
    runIds: string[],
  ): Promise<Array<{ id: string; provider: string }>> {
    if (runIds.length === 0) {
      return Promise.resolve([]);
    }

    return prisma.ingestionRun.findMany({
      where: { id: { in: runIds } },
      select: {
        id: true,
        companySource: {
          select: { provider: true },
        },
      },
    }).then((rows) =>
      rows.map((row) => ({
        id: row.id,
        provider: row.companySource.provider,
      })),
    );
  },

  countJobs(): Promise<number> {
    return prisma.job.count();
  },

  countOpenJobs(): Promise<number> {
    return prisma.job.count({ where: { status: JOB_STATUS_OPEN } });
  },

  countClosedJobs(): Promise<number> {
    return prisma.job.count({ where: { status: JOB_STATUS_CLOSED } });
  },

  countReopenedJobs(): Promise<number> {
    return prisma.job.count({ where: { reopenedAt: { not: null } } });
  },

  countJobsWithoutSource(): Promise<number> {
    return prisma.job.count({ where: { companySourceId: null } });
  },

  async groupJobsBySourceId(): Promise<JobCountBySourceRow[]> {
    const rows = await prisma.job.groupBy({
      by: ["companySourceId"],
      where: { companySourceId: { not: null } },
      _count: { _all: true },
    });

    return rows
      .filter((row): row is typeof row & { companySourceId: string } =>
        row.companySourceId !== null,
      )
      .map((row) => ({
        companySourceId: row.companySourceId,
        count: row._count._all,
      }));
  },

  async groupOpenJobsBySourceId(): Promise<JobCountBySourceRow[]> {
    const rows = await prisma.job.groupBy({
      by: ["companySourceId"],
      where: {
        companySourceId: { not: null },
        status: JOB_STATUS_OPEN,
      },
      _count: { _all: true },
    });

    return rows
      .filter((row): row is typeof row & { companySourceId: string } =>
        row.companySourceId !== null,
      )
      .map((row) => ({
        companySourceId: row.companySourceId,
        count: row._count._all,
      }));
  },

  async groupConnectorErrorsBySourceSince(
    since: Date,
  ): Promise<ConnectorErrorCountBySourceRow[]> {
    const errorsByRun = await prisma.connectorError.groupBy({
      by: ["ingestionRunId"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
    });

    if (errorsByRun.length === 0) {
      return [];
    }

    const runIds = errorsByRun.map((row) => row.ingestionRunId);
    const runs = await prisma.ingestionRun.findMany({
      where: { id: { in: runIds } },
      select: {
        id: true,
        companySourceId: true,
      },
    });

    const sourceIdByRunId = new Map(runs.map((run) => [run.id, run.companySourceId]));
    const countsBySource = new Map<string, number>();

    for (const row of errorsByRun) {
      const companySourceId = sourceIdByRunId.get(row.ingestionRunId);
      if (companySourceId === undefined) {
        continue;
      }

      countsBySource.set(
        companySourceId,
        (countsBySource.get(companySourceId) ?? 0) + row._count._all,
      );
    }

    return [...countsBySource.entries()]
      .map(([companySourceId, count]) => ({ companySourceId, count }))
      .sort((left, right) => right.count - left.count || left.companySourceId.localeCompare(right.companySourceId));
  },

  async aggregateJobTimestamps(): Promise<{
    firstSeenMin: Date | null;
    firstSeenMax: Date | null;
    lastSeenMin: Date | null;
    lastSeenMax: Date | null;
  }> {
    const aggregate = await prisma.job.aggregate({
      _min: { firstSeenAt: true, lastSeenAt: true },
      _max: { firstSeenAt: true, lastSeenAt: true },
    });

    return {
      firstSeenMin: aggregate._min.firstSeenAt,
      firstSeenMax: aggregate._max.firstSeenAt,
      lastSeenMin: aggregate._min.lastSeenAt,
      lastSeenMax: aggregate._max.lastSeenAt,
    };
  },

  async groupOpenJobsByMissingRunCount(): Promise<MissingRunCountRow[]> {
    const rows = await prisma.job.groupBy({
      by: ["missingRunCount"],
      where: { status: JOB_STATUS_OPEN },
      _count: { _all: true },
      orderBy: { missingRunCount: "asc" },
    });

    return rows.map((row) => ({
      missingRunCount: row.missingRunCount,
      count: row._count._all,
    }));
  },

  countRawJobPosts(): Promise<number> {
    return prisma.rawJobPost.count();
  },

  async groupRawJobPostsByProvider(): Promise<ProviderCountRow[]> {
    const rows = await prisma.rawJobPost.groupBy({
      by: ["provider"],
      _count: { _all: true },
      orderBy: { provider: "asc" },
    });

    return mapProviderGroupByRows(rows);
  },

  countDiscoveredCompanySources(): Promise<number> {
    return prisma.discoveredCompanySource.count();
  },

  async groupDiscoveredCompanySourcesByStatus(): Promise<StatusCountRow[]> {
    const rows = await prisma.discoveredCompanySource.groupBy({
      by: ["status"],
      _count: { _all: true },
      orderBy: { status: "asc" },
    });

    return mapGroupByRows(rows, "status");
  },

  async groupDiscoveredCompanySourcesByProvider(): Promise<ProviderCountRow[]> {
    const rows = await prisma.discoveredCompanySource.groupBy({
      by: ["provider"],
      _count: { _all: true },
      orderBy: { provider: "asc" },
    });

    return mapProviderGroupByRows(rows);
  },

  countConvertedDiscoveredCompanySources(): Promise<number> {
    return prisma.discoveredCompanySource.count({
      where: { status: DISCOVERED_SOURCE_STATUS_CONVERTED },
    });
  },

  countSourceDiscoveryRuns(): Promise<number> {
    return prisma.sourceDiscoveryRun.count();
  },

  async groupSourceDiscoveryRunsByStatus(): Promise<StatusCountRow[]> {
    const rows = await prisma.sourceDiscoveryRun.groupBy({
      by: ["status"],
      _count: { _all: true },
      orderBy: { status: "asc" },
    });

    return mapGroupByRows(rows, "status");
  },

  listSourceDiscoveryRunDurations(): Promise<SourceDiscoveryRunDurationRow[]> {
    return prisma.sourceDiscoveryRun.findMany({
      where: {
        startedAt: { not: null },
        finishedAt: { not: null },
      },
      select: {
        startedAt: true,
        finishedAt: true,
      },
    });
  },

  async sumSourceDiscoveryRunCounters(): Promise<SourceDiscoveryRunCounterTotals> {
    const aggregate = await prisma.sourceDiscoveryRun.aggregate({
      _sum: {
        companiesConsidered: true,
        companiesScanned: true,
        companiesFailed: true,
        companiesSkipped: true,
        candidatesCreated: true,
        candidatesUpdated: true,
        candidatesSkipped: true,
      },
    });

    return {
      companiesConsidered: aggregate._sum.companiesConsidered ?? 0,
      companiesScanned: aggregate._sum.companiesScanned ?? 0,
      companiesFailed: aggregate._sum.companiesFailed ?? 0,
      companiesSkipped: aggregate._sum.companiesSkipped ?? 0,
      candidatesCreated: aggregate._sum.candidatesCreated ?? 0,
      candidatesUpdated: aggregate._sum.candidatesUpdated ?? 0,
      candidatesSkipped: aggregate._sum.candidatesSkipped ?? 0,
    };
  },

  async groupSuccessfulIngestionRunsBySourceSince(
    since: Date,
  ): Promise<FailedRunCountBySourceRow[]> {
    const rows = await prisma.ingestionRun.groupBy({
      by: ["companySourceId"],
      where: {
        status: "success",
        startedAt: { gte: since },
      },
      _count: { _all: true },
    });

    return rows
      .map((row) => ({
        companySourceId: row.companySourceId,
        count: row._count?._all ?? 0,
      }))
      .sort((left, right) => right.count - left.count);
  },

  async groupFailedIngestionRunsBySourceSince(
    since: Date,
  ): Promise<FailedRunCountBySourceRow[]> {
    const rows = await prisma.ingestionRun.groupBy({
      by: ["companySourceId"],
      where: {
        status: "failed",
        startedAt: { gte: since },
      },
      _count: { _all: true },
    });

    return rows
      .map((row) => ({
        companySourceId: row.companySourceId,
        count: row._count?._all ?? 0,
      }))
      .sort((left, right) => right.count - left.count);
  },

  async getLatestFailedRunBySourceIds(
    companySourceIds: string[],
    since: Date,
  ): Promise<TopFailingSourceRawRow[]> {
    if (companySourceIds.length === 0) {
      return [];
    }

    const runs = await prisma.ingestionRun.findMany({
      where: {
        companySourceId: { in: companySourceIds },
        status: "failed",
        startedAt: { gte: since },
      },
      orderBy: { startedAt: "desc" },
      select: {
        companySourceId: true,
        startedAt: true,
        finishedAt: true,
        errorMessage: true,
      },
    });

    const latestBySource = new Map<string, TopFailingSourceRawRow>();

    for (const run of runs) {
      if (latestBySource.has(run.companySourceId)) {
        continue;
      }

      latestBySource.set(run.companySourceId, {
        companySourceId: run.companySourceId,
        failedRunsInWindow: 0,
        lastFailureAt: run.finishedAt ?? run.startedAt,
        lastFailureMessage: run.errorMessage,
      });
    }

    return [...latestBySource.values()];
  },
};
