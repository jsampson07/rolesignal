import { beforeEach, describe, expect, it, vi } from "vitest";

import { AtsConnectorError } from "../../connectors/errors.js";
import { getConnector } from "../../connectors/registry.js";
import type {
  AtsConnector,
  ConnectorFetchResult,
  NormalizedExternalJob,
} from "../../connectors/types.js";
import { companySourceRepository } from "../../repositories/company-source.repository.js";
import { connectorErrorRepository } from "../../repositories/connector-error.repository.js";
import { ingestionRunRepository } from "../../repositories/ingestion-run.repository.js";
import { jobIngestionRepository } from "../../repositories/job-ingestion.repository.js";
import { rawJobPostRepository } from "../../repositories/raw-job-post.repository.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../ingestion.errors.js";
import { JOB_STATUS_CLOSED, JOB_STATUS_OPEN } from "../../types/job-status.js";
import {
  ingestionService,
  resolveIngestionRunListLimit,
} from "../ingestion.service.js";

vi.mock("../../connectors/registry.js", () => ({
  getConnector: vi.fn(),
}));

vi.mock("../../repositories/company-source.repository.js", () => ({
  companySourceRepository: {
    getCompanySourceById: vi.fn(),
    updateLastSuccessfulRunAt: vi.fn(),
  },
}));

vi.mock("../../repositories/ingestion-run.repository.js", () => ({
  ingestionRunRepository: {
    getIngestionRunById: vi.fn(),
    listIngestionRunsByCompanySourceId: vi.fn(),
    createIngestionRun: vi.fn(),
    markIngestionRunSucceeded: vi.fn(),
    markIngestionRunFailed: vi.fn(),
  },
}));

vi.mock("../../repositories/raw-job-post.repository.js", () => ({
  rawJobPostRepository: {
    createRawJobPosts: vi.fn(),
  },
}));

vi.mock("../../repositories/job-ingestion.repository.js", () => ({
  jobIngestionRepository: {
    findJobByExternalIdentity: vi.fn(),
    upsertIngestedJob: vi.fn(),
    recordMissingJobsNotInSuccessfulFetch: vi.fn(),
  },
}));

vi.mock("../../repositories/connector-error.repository.js", () => ({
  connectorErrorRepository: {
    createConnectorError: vi.fn(),
  },
}));

const now = new Date("2026-06-02T12:00:00.000Z");

const companySource = {
  id: "src_abc",
  companyId: "company_lumina",
  provider: "greenhouse",
  externalId: "lumina-board",
  displayName: "Greenhouse",
  enabled: true,
  lastSuccessfulRunAt: null,
  createdAt: now,
  updatedAt: now,
  company: {
    id: "company_lumina",
    name: "Lumina Software",
    slug: "lumina-software",
    websiteUrl: null,
    careersUrl: null,
    createdAt: now,
    updatedAt: now,
  },
};

const normalizedJob: NormalizedExternalJob = {
  externalJobId: "101",
  title: "Software Engineer I",
  description: "Build APIs.",
  location: "Remote US",
  jobUrl: "https://boards.example/jobs/101",
  provider: "greenhouse",
  providerUpdatedAt: "2026-06-01T00:00:00.000Z",
  employmentType: "Full-time",
};

const fetchResult: ConnectorFetchResult = {
  provider: "greenhouse",
  externalId: "lumina-board",
  fetchedAt: now,
  jobs: [normalizedJob],
  rawByExternalJobId: {
    "101": { id: 101, title: "Software Engineer I" },
  },
};

function mockConnector(overrides?: Partial<AtsConnector>): AtsConnector {
  return {
    provider: "greenhouse",
    validateConfig: vi.fn((config) => config),
    fetchJobs: vi.fn().mockResolvedValue(fetchResult),
    ...overrides,
  };
}

describe("ingestionService", () => {
  beforeEach(() => {
    vi.mocked(companySourceRepository.getCompanySourceById).mockReset();
    vi.mocked(companySourceRepository.updateLastSuccessfulRunAt).mockReset();
    vi.mocked(getConnector).mockReset();
    vi.mocked(ingestionRunRepository.getIngestionRunById).mockReset();
    vi.mocked(ingestionRunRepository.createIngestionRun).mockReset();
    vi.mocked(ingestionRunRepository.markIngestionRunSucceeded).mockReset();
    vi.mocked(ingestionRunRepository.markIngestionRunFailed).mockReset();
    vi.mocked(rawJobPostRepository.createRawJobPosts).mockReset();
    vi.mocked(jobIngestionRepository.findJobByExternalIdentity).mockReset();
    vi.mocked(jobIngestionRepository.upsertIngestedJob).mockReset();
    vi.mocked(jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch).mockReset();
    vi.mocked(connectorErrorRepository.createConnectorError).mockReset();

    vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue(
      companySource,
    );
    vi.mocked(getConnector).mockReturnValue(mockConnector());
    vi.mocked(ingestionRunRepository.createIngestionRun).mockResolvedValue({
      id: "run_1",
      companySourceId: companySource.id,
      status: "running",
      startedAt: now,
      finishedAt: null,
      jobsFetched: 0,
      jobsCreated: 0,
      jobsUpdated: 0,
      jobsClosed: 0,
      errorMessage: null,
      triggeredBy: "manual",
    });
    vi.mocked(ingestionRunRepository.markIngestionRunSucceeded).mockResolvedValue({
      id: "run_1",
      companySourceId: companySource.id,
      status: "success",
      startedAt: now,
      finishedAt: now,
      jobsFetched: 1,
      jobsCreated: 1,
      jobsUpdated: 0,
      jobsClosed: 0,
      errorMessage: null,
      triggeredBy: "manual",
    });
    vi.mocked(rawJobPostRepository.createRawJobPosts).mockResolvedValue({ count: 1 });
    vi.mocked(jobIngestionRepository.findJobByExternalIdentity).mockResolvedValue(null);
    vi.mocked(jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch).mockResolvedValue(0);
    vi.mocked(companySourceRepository.updateLastSuccessfulRunAt).mockResolvedValue({
      ...companySource,
      lastSuccessfulRunAt: now,
    });
    vi.mocked(jobIngestionRepository.upsertIngestedJob).mockResolvedValue({
      id: "job_1",
      companyId: companySource.companyId,
      companySourceId: companySource.id,
      externalJobId: "101",
      title: normalizedJob.title,
      description: normalizedJob.description,
      location: normalizedJob.location,
      jobUrl: normalizedJob.jobUrl,
      roleFamily: "software_engineering",
      seniority: "entry",
      employmentType: "full_time",
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      closedAt: null,
      missingRunCount: 0,
      reopenedAt: null,
      firstSeenAt: now,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
    });
  });

  it("ingests jobs successfully with run, raw posts, upserts, and success counts", async () => {
    const result = await ingestionService.ingestCompanySource(companySource.id);

    expect(ingestionRunRepository.createIngestionRun).toHaveBeenCalledWith({
      companySourceId: companySource.id,
      triggeredBy: "manual",
    });
    expect(getConnector).toHaveBeenCalledWith("greenhouse");
    expect(rawJobPostRepository.createRawJobPosts).toHaveBeenCalledWith([
      {
        companySourceId: companySource.id,
        ingestionRunId: "run_1",
        externalJobId: "101",
        provider: "greenhouse",
        payload: fetchResult.rawByExternalJobId["101"],
        fetchedAt: now,
      },
    ]);
    expect(jobIngestionRepository.upsertIngestedJob).toHaveBeenCalledWith({
      companyId: companySource.companyId,
      companySourceId: companySource.id,
      externalJobId: "101",
      title: normalizedJob.title,
      description: normalizedJob.description,
      location: normalizedJob.location,
      jobUrl: normalizedJob.jobUrl,
      roleFamily: "software_engineering",
      seniority: "entry",
      employmentType: "full_time",
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      lastSeenAt: now,
    });
    expect(
      jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch,
    ).toHaveBeenCalledWith({
      companySourceId: companySource.id,
      seenExternalJobIds: ["101"],
      closedAt: now,
    });
    expect(ingestionRunRepository.markIngestionRunSucceeded).toHaveBeenCalledWith({
      id: "run_1",
      finishedAt: expect.any(Date),
      jobsFetched: 1,
      jobsCreated: 1,
      jobsUpdated: 0,
      jobsClosed: 0,
    });
    expect(companySourceRepository.updateLastSuccessfulRunAt).toHaveBeenCalledWith({
      id: companySource.id,
      at: expect.any(Date),
    });
    expect(result).toEqual({
      ingestionRunId: "run_1",
      status: "success",
      jobsFetched: 1,
      jobsCreated: 1,
      jobsUpdated: 0,
      jobsClosed: 0,
    });
  });

  it("extracts experience requirements from job descriptions during ingestion", async () => {
    const experiencedJob: NormalizedExternalJob = {
      ...normalizedJob,
      externalJobId: "202",
      title: "Associate Software Engineer",
      description: "3+ years of professional software engineering experience required.",
    };

    vi.mocked(getConnector).mockReturnValue(
      mockConnector({
        fetchJobs: vi.fn().mockResolvedValue({
          ...fetchResult,
          jobs: [experiencedJob],
          rawByExternalJobId: {
            "202": { id: 202, title: experiencedJob.title },
          },
        }),
      }),
    );

    await ingestionService.ingestCompanySource(companySource.id);

    expect(jobIngestionRepository.upsertIngestedJob).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Associate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceConfidence: "high",
        experienceRequirementText: expect.stringContaining("3+ years"),
      }),
    );
  });

  it("extracts skills from job text during ingestion", async () => {
    const skilledJob: NormalizedExternalJob = {
      ...normalizedJob,
      externalJobId: "303",
      title: "Full Stack Engineer",
      description:
        "Build features with TypeScript, React, and PostgreSQL. Experience with AWS and Docker preferred.",
    };

    vi.mocked(getConnector).mockReturnValue(
      mockConnector({
        fetchJobs: vi.fn().mockResolvedValue({
          ...fetchResult,
          jobs: [skilledJob],
          rawByExternalJobId: {
            "303": { id: 303, title: skilledJob.title },
          },
        }),
      }),
    );

    await ingestionService.ingestCompanySource(companySource.id);

    expect(jobIngestionRepository.upsertIngestedJob).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Full Stack Engineer",
        skills: expect.arrayContaining(["AWS", "Docker", "PostgreSQL", "React", "TypeScript"]),
      }),
    );
    expect(
      vi.mocked(jobIngestionRepository.upsertIngestedJob).mock.calls[0]?.[0]?.skills,
    ).toHaveLength(5);
  });

  it("counts re-ingested jobs as updates, not creates", async () => {
    vi.mocked(jobIngestionRepository.findJobByExternalIdentity).mockResolvedValue({
      id: "job_existing",
      companyId: companySource.companyId,
      companySourceId: companySource.id,
      externalJobId: "101",
      title: normalizedJob.title,
      description: normalizedJob.description,
      location: normalizedJob.location,
      jobUrl: normalizedJob.jobUrl,
      roleFamily: "software_engineering",
      seniority: "entry",
      employmentType: "full_time",
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      closedAt: null,
      missingRunCount: 0,
      reopenedAt: null,
      firstSeenAt: new Date("2026-01-01T00:00:00.000Z"),
      lastSeenAt: new Date("2026-01-01T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const result = await ingestionService.ingestCompanySource(companySource.id);

    expect(result.jobsCreated).toBe(0);
    expect(result.jobsUpdated).toBe(1);
    expect(jobIngestionRepository.upsertIngestedJob).toHaveBeenCalledWith(
      expect.objectContaining({
        experienceMinYears: null,
        experienceMaxYears: null,
        experienceRequirementText: null,
        experienceConfidence: null,
      }),
    );
    expect(ingestionRunRepository.markIngestionRunSucceeded).toHaveBeenCalledWith(
      expect.objectContaining({
        jobsCreated: 0,
        jobsUpdated: 1,
      }),
    );
  });

  it("throws when the company source is missing without fetching", async () => {
    vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue(null);

    await expect(
      ingestionService.ingestCompanySource("missing_source"),
    ).rejects.toMatchObject({
      name: "IngestionServiceError",
      code: "COMPANY_SOURCE_NOT_FOUND",
    });

    expect(ingestionRunRepository.createIngestionRun).not.toHaveBeenCalled();
    expect(getConnector).not.toHaveBeenCalled();
  });

  it("throws when the company source is disabled without fetching", async () => {
    vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue({
      ...companySource,
      enabled: false,
    });

    await expect(ingestionService.ingestCompanySource(companySource.id)).rejects.toMatchObject(
      {
        name: "IngestionServiceError",
        code: "COMPANY_SOURCE_DISABLED",
      },
    );

    expect(ingestionRunRepository.createIngestionRun).not.toHaveBeenCalled();
    expect(getConnector).not.toHaveBeenCalled();
  });

  it("records connector errors and marks the run failed on fetch failure", async () => {
    const connectorError = new AtsConnectorError({
      code: "HTTP_404",
      message: "Board not found",
      retryable: false,
    });

    vi.mocked(getConnector).mockReturnValue(
      mockConnector({
        fetchJobs: vi.fn().mockRejectedValue(connectorError),
      }),
    );

    await expect(ingestionService.ingestCompanySource(companySource.id)).rejects.toBeInstanceOf(
      IngestionFailedError,
    );

    expect(connectorErrorRepository.createConnectorError).toHaveBeenCalledWith({
      ingestionRunId: "run_1",
      code: "HTTP_404",
      message: "Board not found",
      retryable: false,
      rawContext: undefined,
    });
    expect(ingestionRunRepository.markIngestionRunFailed).toHaveBeenCalledWith({
      id: "run_1",
      errorMessage: "Board not found",
      jobsFetched: 0,
      jobsCreated: 0,
      jobsUpdated: 0,
      jobsClosed: 0,
    });
    expect(rawJobPostRepository.createRawJobPosts).not.toHaveBeenCalled();
    expect(
      jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch,
    ).not.toHaveBeenCalled();
  });

  it("reports jobsClosed only for jobs that reached the closure threshold", async () => {
    vi.mocked(jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch).mockResolvedValue(
      2,
    );

    const result = await ingestionService.ingestCompanySource(companySource.id);

    expect(
      jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch,
    ).toHaveBeenCalledWith({
      companySourceId: companySource.id,
      seenExternalJobIds: ["101"],
      closedAt: now,
    });
    expect(ingestionRunRepository.markIngestionRunSucceeded).toHaveBeenCalledWith(
      expect.objectContaining({
        jobsClosed: 2,
      }),
    );
    expect(result.jobsClosed).toBe(2);
  });

  it("passes an empty seen set when the fetch returns no jobs", async () => {
    vi.mocked(getConnector).mockReturnValue(
      mockConnector({
        fetchJobs: vi.fn().mockResolvedValue({
          ...fetchResult,
          jobs: [],
        }),
      }),
    );
    vi.mocked(jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch).mockResolvedValue(
      0,
    );

    const result = await ingestionService.ingestCompanySource(companySource.id);

    expect(
      jobIngestionRepository.recordMissingJobsNotInSuccessfulFetch,
    ).toHaveBeenCalledWith({
      companySourceId: companySource.id,
      seenExternalJobIds: [],
      closedAt: now,
    });
    expect(result.jobsClosed).toBe(0);
    expect(result.jobsFetched).toBe(0);
  });

  it("reopens a previously closed job with reopenedAt and reset lifecycle fields", async () => {
    vi.mocked(jobIngestionRepository.findJobByExternalIdentity).mockResolvedValue({
      id: "job_existing",
      companyId: companySource.companyId,
      companySourceId: companySource.id,
      externalJobId: "101",
      title: normalizedJob.title,
      description: normalizedJob.description,
      location: normalizedJob.location,
      jobUrl: normalizedJob.jobUrl,
      roleFamily: "software_engineering",
      seniority: "entry",
      employmentType: "full_time",
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_CLOSED,
      closedAt: new Date("2026-05-01T00:00:00.000Z"),
      missingRunCount: 3,
      reopenedAt: null,
      firstSeenAt: new Date("2026-01-01T00:00:00.000Z"),
      lastSeenAt: new Date("2026-05-01T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-05-01T00:00:00.000Z"),
    });

    await ingestionService.ingestCompanySource(companySource.id);

    expect(jobIngestionRepository.upsertIngestedJob).toHaveBeenCalledWith(
      expect.objectContaining({
        status: JOB_STATUS_OPEN,
        lastSeenAt: now,
        reopenedAt: now,
      }),
    );
  });

  it("does not pass reopenedAt when the job was already open", async () => {
    vi.mocked(jobIngestionRepository.findJobByExternalIdentity).mockResolvedValue({
      id: "job_existing",
      companyId: companySource.companyId,
      companySourceId: companySource.id,
      externalJobId: "101",
      title: normalizedJob.title,
      description: normalizedJob.description,
      location: normalizedJob.location,
      jobUrl: normalizedJob.jobUrl,
      roleFamily: "software_engineering",
      seniority: "entry",
      employmentType: "full_time",
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceRequirementText: null,
      experienceConfidence: null,
      skills: [],
      status: JOB_STATUS_OPEN,
      closedAt: null,
      missingRunCount: 0,
      reopenedAt: null,
      firstSeenAt: new Date("2026-01-01T00:00:00.000Z"),
      lastSeenAt: new Date("2026-01-01T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    await ingestionService.ingestCompanySource(companySource.id);

    const upsertCall = vi.mocked(jobIngestionRepository.upsertIngestedJob).mock
      .calls[0]?.[0];
    expect(upsertCall).not.toHaveProperty("reopenedAt");
  });

  it("appends raw job posts per run instead of deduping to latest only", async () => {
    vi.mocked(ingestionRunRepository.createIngestionRun)
      .mockResolvedValueOnce({
        id: "run_1",
        companySourceId: companySource.id,
        status: "running",
        startedAt: now,
        finishedAt: null,
        jobsFetched: 0,
        jobsCreated: 0,
        jobsUpdated: 0,
        jobsClosed: 0,
        errorMessage: null,
        triggeredBy: "manual",
      })
      .mockResolvedValueOnce({
        id: "run_2",
        companySourceId: companySource.id,
        status: "running",
        startedAt: now,
        finishedAt: null,
        jobsFetched: 0,
        jobsCreated: 0,
        jobsUpdated: 0,
        jobsClosed: 0,
        errorMessage: null,
        triggeredBy: "manual",
      });

    await ingestionService.ingestCompanySource(companySource.id);
    await ingestionService.ingestCompanySource(companySource.id);

    expect(rawJobPostRepository.createRawJobPosts).toHaveBeenCalledTimes(2);
    expect(rawJobPostRepository.createRawJobPosts).toHaveBeenNthCalledWith(1, [
      expect.objectContaining({ ingestionRunId: "run_1" }),
    ]);
    expect(rawJobPostRepository.createRawJobPosts).toHaveBeenNthCalledWith(2, [
      expect.objectContaining({ ingestionRunId: "run_2" }),
    ]);
  });

  describe("listIngestionRunsForCompanySource", () => {
    const ingestionRunRecord = {
      id: "run_1",
      companySourceId: companySource.id,
      status: "failed",
      startedAt: now,
      finishedAt: now,
      jobsFetched: 0,
      jobsCreated: 0,
      jobsUpdated: 0,
      jobsClosed: 0,
      errorMessage: "Board not found",
      triggeredBy: "api-enqueue",
      connectorErrors: [
        {
          id: "err_1",
          ingestionRunId: "run_1",
          code: "HTTP_404",
          message: "Board not found",
          retryable: false,
          rawContext: { cause: "not found" },
          createdAt: now,
        },
      ],
    };

    beforeEach(() => {
      vi.mocked(companySourceRepository.getCompanySourceById).mockReset();
      vi.mocked(ingestionRunRepository.listIngestionRunsByCompanySourceId).mockReset();
    });

    it("throws when the company source is not found", async () => {
      vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue(null);

      await expect(
        ingestionService.listIngestionRunsForCompanySource("missing_src"),
      ).rejects.toMatchObject({
        name: "IngestionServiceError",
        code: "COMPANY_SOURCE_NOT_FOUND",
      });

      expect(
        ingestionRunRepository.listIngestionRunsByCompanySourceId,
      ).not.toHaveBeenCalled();
    });

    it("returns mapped runs for an existing company source without checking enabled", async () => {
      vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue({
        ...companySource,
        enabled: false,
      });
      vi.mocked(
        ingestionRunRepository.listIngestionRunsByCompanySourceId,
      ).mockResolvedValue([ingestionRunRecord]);

      const result = await ingestionService.listIngestionRunsForCompanySource(
        companySource.id,
      );

      expect(companySourceRepository.getCompanySourceById).toHaveBeenCalledWith(
        companySource.id,
      );
      expect(
        ingestionRunRepository.listIngestionRunsByCompanySourceId,
      ).toHaveBeenCalledWith({
        companySourceId: companySource.id,
        limit: 20,
      });
      expect(result).toEqual({
        companySourceId: companySource.id,
        runs: [
          {
            id: "run_1",
            status: "failed",
            triggeredBy: "api-enqueue",
            startedAt: now,
            finishedAt: now,
            jobsFetched: 0,
            jobsCreated: 0,
            jobsUpdated: 0,
            jobsClosed: 0,
            errorMessage: "Board not found",
            connectorErrors: [
              {
                id: "err_1",
                code: "HTTP_404",
                message: "Board not found",
                retryable: false,
                createdAt: now,
              },
            ],
          },
        ],
      });
    });

    it("passes a capped limit to the repository", async () => {
      vi.mocked(companySourceRepository.getCompanySourceById).mockResolvedValue(
        companySource,
      );
      vi.mocked(
        ingestionRunRepository.listIngestionRunsByCompanySourceId,
      ).mockResolvedValue([]);

      await ingestionService.listIngestionRunsForCompanySource(companySource.id, {
        limit: 250,
      });

      expect(
        ingestionRunRepository.listIngestionRunsByCompanySourceId,
      ).toHaveBeenCalledWith({
        companySourceId: companySource.id,
        limit: 100,
      });
    });
  });

  describe("resolveIngestionRunListLimit", () => {
    it("defaults invalid limits to 20", () => {
      expect(resolveIngestionRunListLimit(undefined)).toBe(20);
      expect(resolveIngestionRunListLimit("abc")).toBe(20);
      expect(resolveIngestionRunListLimit(0)).toBe(20);
      expect(resolveIngestionRunListLimit(-3)).toBe(20);
    });

    it("caps valid limits at 100", () => {
      expect(resolveIngestionRunListLimit(5)).toBe(5);
      expect(resolveIngestionRunListLimit("25")).toBe(25);
      expect(resolveIngestionRunListLimit(100)).toBe(100);
      expect(resolveIngestionRunListLimit(101)).toBe(100);
    });
  });

  describe("getIngestionRunById", () => {
    const ingestionRunRecord = {
      id: "run_1",
      companySourceId: companySource.id,
      status: "success",
      startedAt: now,
      finishedAt: now,
      jobsFetched: 12,
      jobsCreated: 8,
      jobsUpdated: 4,
      jobsClosed: 0,
      errorMessage: null,
      triggeredBy: "manual",
      companySource,
      connectorErrors: [],
    };

    it("returns mapped ingestion run status when the run exists", async () => {
      vi.mocked(ingestionRunRepository.getIngestionRunById).mockResolvedValue(
        ingestionRunRecord,
      );

      const result = await ingestionService.getIngestionRunById("run_1");

      expect(ingestionRunRepository.getIngestionRunById).toHaveBeenCalledWith("run_1");
      expect(result).toEqual({
        id: "run_1",
        status: "success",
        triggeredBy: "manual",
        startedAt: now,
        finishedAt: now,
        jobsFetched: 12,
        jobsCreated: 8,
        jobsUpdated: 4,
        jobsClosed: 0,
        errorMessage: null,
        companySource: {
          id: companySource.id,
          provider: companySource.provider,
          externalId: companySource.externalId,
          displayName: companySource.displayName,
          company: {
            id: companySource.company.id,
            name: companySource.company.name,
            slug: companySource.company.slug,
          },
        },
        connectorErrors: [],
      });
    });

    it("throws when the ingestion run is not found", async () => {
      vi.mocked(ingestionRunRepository.getIngestionRunById).mockResolvedValue(null);

      await expect(ingestionService.getIngestionRunById("missing_run")).rejects.toMatchObject(
        {
          name: "IngestionServiceError",
          code: "INGESTION_RUN_NOT_FOUND",
        },
      );

      expect(ingestionRunRepository.getIngestionRunById).toHaveBeenCalledWith(
        "missing_run",
      );
    });
  });
});
