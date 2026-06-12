import type { Prisma } from "@prisma/client";

import { AtsConnectorError } from "../connectors/errors.js";
import { getConnector } from "../connectors/registry.js";
import type {
  AtsProvider,
  CompanySourceConfig,
  ConnectorFetchResult,
  NormalizedExternalJob,
} from "../connectors/types.js";
import { companySourceRepository } from "../repositories/company-source.repository.js";
import { connectorErrorRepository } from "../repositories/connector-error.repository.js";
import { ingestionRunRepository } from "../repositories/ingestion-run.repository.js";
import {
  jobIngestionRepository,
  type UpsertIngestedJobInput,
} from "../repositories/job-ingestion.repository.js";
import { rawJobPostRepository } from "../repositories/raw-job-post.repository.js";
import { extractExperienceRequirement } from "../job-taxonomy/extract-experience-requirement.js";
import { extractJobSkills } from "../job-taxonomy/extract-job-skills.js";
import { normalizeIngestedJobTaxonomy } from "../job-taxonomy/normalize-ingested-job-taxonomy.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN } from "../types/job-status.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "./ingestion.errors.js";

export type IngestCompanySourceOptions = {
  /** Defaults to `"manual"`. */
  triggeredBy?: string;
};

export type IngestCompanySourceResult = {
  ingestionRunId: string;
  status: "success";
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
};

export const DEFAULT_INGESTION_RUN_LIST_LIMIT = 20;
export const MAX_INGESTION_RUN_LIST_LIMIT = 100;

export type IngestionRunListConnectorErrorSummary = {
  id: string;
  code: string;
  message: string;
  retryable: boolean;
  createdAt: Date;
};

export type IngestionRunListItem = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
  finishedAt: Date | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  connectorErrors: IngestionRunListConnectorErrorSummary[];
};

export type ListIngestionRunsForCompanySourceResult = {
  companySourceId: string;
  runs: IngestionRunListItem[];
};

export type ListIngestionRunsForCompanySourceOptions = {
  limit?: unknown;
};

export function resolveIngestionRunListLimit(limit?: unknown): number {
  if (limit === undefined) {
    return DEFAULT_INGESTION_RUN_LIST_LIMIT;
  }

  const parsed = typeof limit === "number" ? limit : Number(limit);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return DEFAULT_INGESTION_RUN_LIST_LIMIT;
  }

  return Math.min(parsed, MAX_INGESTION_RUN_LIST_LIMIT);
}

export type IngestionRunStatusResponse = {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
  finishedAt: Date | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  companySource: {
    id: string;
    provider: string;
    externalId: string;
    displayName: string | null;
    company: {
      id: string;
      name: string;
      slug: string;
    };
  };
  connectorErrors: Array<{
    id: string;
    code: string;
    message: string;
    retryable: boolean;
    rawContext: unknown;
    createdAt: Date;
  }>;
};

const ATS_PROVIDERS: readonly AtsProvider[] = ["greenhouse", "lever", "ashby"];

function isAtsProvider(value: string): value is AtsProvider {
  return (ATS_PROVIDERS as readonly string[]).includes(value);
}

function normalizeEmploymentType(value: string | null): string | null {
  if (value === null || value.trim().length === 0) {
    return null;
  }

  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");

  if (normalized === "full_time" || normalized === "fulltime") {
    return "full_time";
  }

  if (normalized === "internship" || normalized === "intern") {
    return "internship";
  }

  return null;
}

function toNullableJobUrl(jobUrl: string): string | null {
  const trimmed = jobUrl.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildCompanySourceConfig(source: {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  enabled: boolean;
}): CompanySourceConfig {
  if (!isAtsProvider(source.provider)) {
    throw new AtsConnectorError({
      code: "UNSUPPORTED_PROVIDER",
      message: `ATS provider "${source.provider}" is not supported`,
      retryable: false,
    });
  }

  return {
    companySourceId: source.id,
    companyId: source.companyId,
    provider: source.provider,
    externalId: source.externalId,
    enabled: source.enabled,
  };
}

function mapNormalizedJobToUpsertInput(
  source: { id: string; companyId: string },
  job: NormalizedExternalJob,
  lastSeenAt: Date,
): UpsertIngestedJobInput {
  const employmentType = normalizeEmploymentType(job.employmentType);
  const taxonomy = normalizeIngestedJobTaxonomy({
    title: job.title,
    employmentType,
  });
  const experience = extractExperienceRequirement({
    title: job.title,
    description: job.description,
  });
  const skills = extractJobSkills({
    title: job.title,
    description: job.description,
  });

  return {
    companyId: source.companyId,
    companySourceId: source.id,
    externalJobId: job.externalJobId,
    title: job.title,
    description: job.description,
    location: job.location,
    jobUrl: toNullableJobUrl(job.jobUrl),
    roleFamily: taxonomy.roleFamily,
    seniority: taxonomy.seniority,
    employmentType,
    experienceMinYears: experience.experienceMinYears,
    experienceMaxYears: experience.experienceMaxYears,
    experienceRequirementText: experience.experienceRequirementText,
    experienceConfidence: experience.experienceConfidence,
    skills,
    status: JOB_STATUS_OPEN,
    lastSeenAt,
  };
}

function buildRawJobPosts(
  source: { id: string },
  runId: string,
  fetchResult: ConnectorFetchResult,
) {
  return fetchResult.jobs.map((job) => ({
    companySourceId: source.id,
    ingestionRunId: runId,
    externalJobId: job.externalJobId,
    provider: fetchResult.provider,
    payload: fetchResult.rawByExternalJobId[job.externalJobId] ?? job,
    fetchedAt: fetchResult.fetchedAt,
  }));
}

function connectorErrorContext(error: unknown): Prisma.InputJsonValue | undefined {
  if (error instanceof AtsConnectorError) {
    if (error.cause === undefined) {
      return undefined;
    }

    return {
      cause:
        error.cause instanceof Error ? error.cause.message : String(error.cause),
    };
  }

  if (error instanceof Error) {
    return { cause: error.message };
  }

  return undefined;
}

function toConnectorErrorFields(error: unknown): {
  code: string;
  message: string;
  retryable: boolean;
} {
  if (error instanceof AtsConnectorError) {
    return {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
    };
  }

  if (error instanceof Error) {
    return {
      code: "UNEXPECTED_ERROR",
      message: error.message,
      retryable: false,
    };
  }

  return {
    code: "UNEXPECTED_ERROR",
    message: "Ingestion failed with an unknown error",
    retryable: false,
  };
}

async function failIngestionRun(
  ingestionRunId: string,
  error: unknown,
  counts: {
    jobsFetched: number;
    jobsCreated: number;
    jobsUpdated: number;
  },
): Promise<never> {
  const fields = toConnectorErrorFields(error);

  await connectorErrorRepository.createConnectorError({
    ingestionRunId,
    code: fields.code,
    message: fields.message,
    retryable: fields.retryable,
    rawContext: connectorErrorContext(error),
  });

  await ingestionRunRepository.markIngestionRunFailed({
    id: ingestionRunId,
    errorMessage: fields.message,
    jobsFetched: counts.jobsFetched,
    jobsCreated: counts.jobsCreated,
    jobsUpdated: counts.jobsUpdated,
    jobsClosed: 0,
  });

  throw new IngestionFailedError(ingestionRunId, fields.message);
}

function toIngestionRunListItem(run: {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
  finishedAt: Date | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  connectorErrors: Array<{
    id: string;
    code: string;
    message: string;
    retryable: boolean;
    createdAt: Date;
  }>;
}): IngestionRunListItem {
  return {
    id: run.id,
    status: run.status,
    triggeredBy: run.triggeredBy,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    jobsFetched: run.jobsFetched,
    jobsCreated: run.jobsCreated,
    jobsUpdated: run.jobsUpdated,
    jobsClosed: run.jobsClosed,
    errorMessage: run.errorMessage,
    connectorErrors: run.connectorErrors.map((error) => ({
      id: error.id,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      createdAt: error.createdAt,
    })),
  };
}

function toIngestionRunStatusResponse(run: {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
  finishedAt: Date | null;
  jobsFetched: number;
  jobsCreated: number;
  jobsUpdated: number;
  jobsClosed: number;
  errorMessage: string | null;
  companySource: {
    id: string;
    provider: string;
    externalId: string;
    displayName: string | null;
    company: {
      id: string;
      name: string;
      slug: string;
    };
  };
  connectorErrors: Array<{
    id: string;
    code: string;
    message: string;
    retryable: boolean;
    rawContext: unknown;
    createdAt: Date;
  }>;
}): IngestionRunStatusResponse {
  return {
    id: run.id,
    status: run.status,
    triggeredBy: run.triggeredBy,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    jobsFetched: run.jobsFetched,
    jobsCreated: run.jobsCreated,
    jobsUpdated: run.jobsUpdated,
    jobsClosed: run.jobsClosed,
    errorMessage: run.errorMessage,
    companySource: {
      id: run.companySource.id,
      provider: run.companySource.provider,
      externalId: run.companySource.externalId,
      displayName: run.companySource.displayName,
      company: {
        id: run.companySource.company.id,
        name: run.companySource.company.name,
        slug: run.companySource.company.slug,
      },
    },
    connectorErrors: run.connectorErrors.map((error) => ({
      id: error.id,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      rawContext: error.rawContext,
      createdAt: error.createdAt,
    })),
  };
}

export const ingestionService = {
  async getIngestionRunById(
    ingestionRunId: string,
  ): Promise<IngestionRunStatusResponse> {
    const run = await ingestionRunRepository.getIngestionRunById(ingestionRunId);

    if (run === null) {
      throw new IngestionServiceError(
        "INGESTION_RUN_NOT_FOUND",
        `Ingestion run "${ingestionRunId}" was not found`,
      );
    }

    return toIngestionRunStatusResponse(run);
  },

  async listIngestionRunsForCompanySource(
    companySourceId: string,
    options?: ListIngestionRunsForCompanySourceOptions,
  ): Promise<ListIngestionRunsForCompanySourceResult> {
    const source = await companySourceRepository.getCompanySourceById(companySourceId);
    if (source === null) {
      throw new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      );
    }

    const limit = resolveIngestionRunListLimit(options?.limit);
    const runs = await ingestionRunRepository.listIngestionRunsByCompanySourceId({
      companySourceId: source.id,
      limit,
    });

    return {
      companySourceId: source.id,
      runs: runs.map(toIngestionRunListItem),
    };
  },

  async ingestCompanySource(
    companySourceId: string,
    options?: IngestCompanySourceOptions,
  ): Promise<IngestCompanySourceResult> {
    const triggeredBy = options?.triggeredBy ?? "manual";

    const source = await companySourceRepository.getCompanySourceById(companySourceId);
    if (source === null) {
      throw new IngestionServiceError(
        "COMPANY_SOURCE_NOT_FOUND",
        `Company source "${companySourceId}" was not found`,
      );
    }

    if (!source.enabled) {
      throw new IngestionServiceError(
        "COMPANY_SOURCE_DISABLED",
        `Company source "${companySourceId}" is disabled`,
      );
    }

    const run = await ingestionRunRepository.createIngestionRun({
      companySourceId: source.id,
      triggeredBy,
    });

    let jobsFetched = 0;
    let jobsCreated = 0;
    let jobsUpdated = 0;

    try {
      const connectorConfig = buildCompanySourceConfig(source);
      const connector = getConnector(connectorConfig.provider);
      const validatedConfig = connector.validateConfig(connectorConfig);
      const fetchResult = await connector.fetchJobs(validatedConfig);

      jobsFetched = fetchResult.jobs.length;

      await rawJobPostRepository.createRawJobPosts(
        buildRawJobPosts(source, run.id, fetchResult),
      );

      const lastSeenAt = fetchResult.fetchedAt;

      const seenExternalJobIds: string[] = [];

      for (const job of fetchResult.jobs) {
        seenExternalJobIds.push(job.externalJobId);

        const existing = await jobIngestionRepository.findJobByExternalIdentity(
          source.id,
          job.externalJobId,
        );

        const reopenedAt =
          existing?.status === JOB_STATUS_CLOSED ? lastSeenAt : undefined;

        await jobIngestionRepository.upsertIngestedJob({
          ...mapNormalizedJobToUpsertInput(source, job, lastSeenAt),
          ...(reopenedAt !== undefined ? { reopenedAt } : {}),
        });

        if (existing === null) {
          jobsCreated += 1;
        } else {
          jobsUpdated += 1;
        }
      }

      const jobsClosed =
        await jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch({
          companySourceId: source.id,
          seenExternalJobIds,
          closedAt: lastSeenAt,
        });

      const finishedAt = new Date();

      await ingestionRunRepository.markIngestionRunSucceeded({
        id: run.id,
        finishedAt,
        jobsFetched,
        jobsCreated,
        jobsUpdated,
        jobsClosed,
      });

      await companySourceRepository.updateLastSuccessfulRunAt({
        id: source.id,
        at: finishedAt,
      });

      return {
        ingestionRunId: run.id,
        status: "success",
        jobsFetched,
        jobsCreated,
        jobsUpdated,
        jobsClosed,
      };
    } catch (error) {
      if (error instanceof IngestionFailedError) {
        throw error;
      }

      return failIngestionRun(run.id, error, {
        jobsFetched,
        jobsCreated,
        jobsUpdated,
      });
    }
  },
};
