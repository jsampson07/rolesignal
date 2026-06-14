import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findAllWithCareersUrl: vi.fn(),
  },
}));

vi.mock("../../repositories/source-discovery-run.repository.js", () => ({
  sourceDiscoveryRunRepository: {
    createQueuedRun: vi.fn(),
    findActiveRun: vi.fn(),
    findById: vi.fn(),
    setQueueJobId: vi.fn(),
    markRunning: vi.fn(),
    updateProgress: vi.fn(),
    markCompleted: vi.fn(),
    markFailed: vi.fn(),
    listRecent: vi.fn(),
  },
}));

vi.mock("../source-discovery-batch-enqueue.service.js", () => ({
  sourceDiscoveryBatchEnqueueService: {
    enqueueBatchRun: vi.fn(),
  },
}));

vi.mock("../source-discovery.service.js", () => ({
  sourceDiscoveryService: {
    runDiscoveryForCompany: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { sourceDiscoveryRunRepository } from "../../repositories/source-discovery-run.repository.js";
import { SourceDiscoveryBatchEnqueueUnavailableError } from "../source-discovery-batch.errors.js";
import { sourceDiscoveryBatchEnqueueService } from "../source-discovery-batch-enqueue.service.js";
import { sourceDiscoveryBatchService } from "../source-discovery-batch.service.js";
import { SourceDiscoveryError } from "../source-discovery.errors.js";
import { sourceDiscoveryService } from "../source-discovery.service.js";

const now = new Date("2026-06-14T12:00:00.000Z");

const companyA = {
  id: "company_a",
  name: "Acme Corp",
  slug: "acme-corp",
  websiteUrl: "https://acme.example",
  careersUrl: "https://acme.example/careers",
  createdAt: now,
  updatedAt: now,
};

const companyB = {
  id: "company_b",
  name: "Beta Inc",
  slug: "beta-inc",
  websiteUrl: null,
  careersUrl: "https://beta.example/careers",
  createdAt: now,
  updatedAt: now,
};

function mockRun(overrides?: Record<string, unknown>) {
  return {
    id: "run_1",
    status: "queued",
    scope: "all_with_careers_url",
    triggeredBy: "admin",
    createdAt: now,
    updatedAt: now,
    startedAt: null,
    finishedAt: null,
    companiesConsidered: 0,
    companiesScanned: 0,
    companiesFailed: 0,
    companiesSkipped: 0,
    candidatesCreated: 0,
    candidatesUpdated: 0,
    candidatesSkipped: 0,
    errorMessage: null,
    failures: null,
    queueJobId: null,
    ...overrides,
  };
}

describe("sourceDiscoveryBatchService.createBatchRun", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryRunRepository.findActiveRun).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.createQueuedRun).mockReset();
    vi.mocked(sourceDiscoveryBatchEnqueueService.enqueueBatchRun).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.setQueueJobId).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.markFailed).mockReset();

    vi.mocked(sourceDiscoveryRunRepository.findActiveRun).mockResolvedValue(null);
    vi.mocked(sourceDiscoveryRunRepository.createQueuedRun).mockResolvedValue(mockRun());
    vi.mocked(sourceDiscoveryBatchEnqueueService.enqueueBatchRun).mockResolvedValue({
      status: "queued",
      queueName: "source-discovery",
      jobName: "run-source-discovery-batch",
      jobId: "job_1",
      runId: "run_1",
      triggeredBy: "admin-batch",
    });
    vi.mocked(sourceDiscoveryRunRepository.setQueueJobId).mockResolvedValue(
      mockRun({ queueJobId: "job_1" }),
    );
  });

  it("creates a queued run and enqueues a batch job", async () => {
    const result = await sourceDiscoveryBatchService.createBatchRun();

    expect(sourceDiscoveryRunRepository.createQueuedRun).toHaveBeenCalledWith({
      scope: "all_with_careers_url",
      triggeredBy: "admin",
    });
    expect(sourceDiscoveryBatchEnqueueService.enqueueBatchRun).toHaveBeenCalledWith("run_1", {
      triggeredBy: "admin",
    });
    expect(result.run.status).toBe("queued");
    expect(result.run.queueJobId).toBe("job_1");
  });

  it("rejects when another batch is already active", async () => {
    vi.mocked(sourceDiscoveryRunRepository.findActiveRun).mockResolvedValue(
      mockRun({ status: "running", startedAt: now }),
    );

    await expect(sourceDiscoveryBatchService.createBatchRun()).rejects.toMatchObject({
      code: "BATCH_ALREADY_RUNNING",
      activeRun: expect.objectContaining({ id: "run_1", status: "running" }),
    });
    expect(sourceDiscoveryRunRepository.createQueuedRun).not.toHaveBeenCalled();
  });

  it("marks the run failed when enqueue is unavailable", async () => {
    vi.mocked(sourceDiscoveryBatchEnqueueService.enqueueBatchRun).mockRejectedValue(
      new SourceDiscoveryBatchEnqueueUnavailableError("Source discovery queue is unavailable"),
    );
    vi.mocked(sourceDiscoveryRunRepository.markFailed).mockResolvedValue(
      mockRun({ status: "failed", errorMessage: "Source discovery queue is unavailable" }),
    );

    await expect(sourceDiscoveryBatchService.createBatchRun()).rejects.toBeInstanceOf(
      SourceDiscoveryBatchEnqueueUnavailableError,
    );
    expect(sourceDiscoveryRunRepository.markFailed).toHaveBeenCalledWith(
      "run_1",
      "Source discovery queue is unavailable",
      expect.any(Date),
    );
  });
});

describe("sourceDiscoveryBatchService.executeBatchRun", () => {
  beforeEach(() => {
    vi.mocked(sourceDiscoveryRunRepository.findById).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.markRunning).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.updateProgress).mockReset();
    vi.mocked(sourceDiscoveryRunRepository.markCompleted).mockReset();
    vi.mocked(companyRepository.findAllWithCareersUrl).mockReset();
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockReset();

    vi.mocked(sourceDiscoveryRunRepository.findById).mockResolvedValue(mockRun());
    vi.mocked(sourceDiscoveryRunRepository.markRunning).mockResolvedValue(
      mockRun({ status: "running", startedAt: now }) as Awaited<
        ReturnType<typeof sourceDiscoveryRunRepository.markRunning>
      >,
    );
    vi.mocked(sourceDiscoveryRunRepository.updateProgress).mockResolvedValue(
      mockRun({ status: "running", startedAt: now }) as Awaited<
        ReturnType<typeof sourceDiscoveryRunRepository.updateProgress>
      >,
    );
    vi.mocked(companyRepository.findAllWithCareersUrl).mockResolvedValue([companyA, companyB]);
  });

  it("aggregates counters and completes when one company fails", async () => {
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany)
      .mockResolvedValueOnce({
        companyId: companyA.id,
        careersUrl: companyA.careersUrl!,
        scannedAt: now.toISOString(),
        candidates: [
          {
            id: "disc_1",
            provider: "greenhouse",
            externalId: "acme",
            sourceUrl: "https://boards.greenhouse.io/acme",
            status: "pending",
            confidence: 0.95,
            outcome: "created",
          },
          {
            id: "disc_2",
            provider: "greenhouse",
            externalId: "acme-old",
            sourceUrl: "https://boards.greenhouse.io/acme-old",
            status: "pending",
            confidence: 0.9,
            outcome: "updated",
          },
        ],
        skipped: [{ provider: "greenhouse", externalId: "other", reason: "already_registered" }],
      })
      .mockRejectedValueOnce(
        new SourceDiscoveryError("CAREERS_PAGE_FETCH_FAILED", "Could not fetch careers page"),
      );

    vi.mocked(sourceDiscoveryRunRepository.markCompleted).mockImplementation(
      ((_id, input) =>
        Promise.resolve(
          mockRun({
            status: "completed",
            finishedAt: now,
            startedAt: now,
            companiesConsidered: input.companiesConsidered,
            companiesScanned: input.companiesScanned,
            companiesFailed: input.companiesFailed,
            companiesSkipped: input.companiesSkipped,
            candidatesCreated: input.candidatesCreated,
            candidatesUpdated: input.candidatesUpdated,
            candidatesSkipped: input.candidatesSkipped,
            failures: input.failures,
          }),
        )) as typeof sourceDiscoveryRunRepository.markCompleted,
    );

    const result = await sourceDiscoveryBatchService.executeBatchRun("run_1");

    expect(sourceDiscoveryService.runDiscoveryForCompany).toHaveBeenCalledTimes(2);
    expect(result.status).toBe("completed");
    expect(result.companiesConsidered).toBe(2);
    expect(result.companiesScanned).toBe(1);
    expect(result.companiesFailed).toBe(1);
    expect(result.candidatesCreated).toBe(1);
    expect(result.candidatesUpdated).toBe(1);
    expect(result.candidatesSkipped).toBe(1);
    expect(result.failures).toEqual([
      {
        companyId: companyB.id,
        companyName: companyB.name,
        code: "CAREERS_PAGE_FETCH_FAILED",
        message: "Could not fetch careers page",
      },
    ]);
  });

  it("filters out companies with blank careers URLs", async () => {
    vi.mocked(companyRepository.findAllWithCareersUrl).mockResolvedValue([
      companyA,
      { ...companyB, careersUrl: "   " },
    ]);
    vi.mocked(sourceDiscoveryService.runDiscoveryForCompany).mockResolvedValue({
      companyId: companyA.id,
      careersUrl: companyA.careersUrl!,
      scannedAt: now.toISOString(),
      candidates: [],
      skipped: [],
    });
    vi.mocked(sourceDiscoveryRunRepository.markCompleted).mockImplementation(
      ((_id, input) =>
        Promise.resolve(
          mockRun({
            status: "completed",
            finishedAt: now,
            startedAt: now,
            companiesConsidered: input.companiesConsidered,
            companiesScanned: input.companiesScanned,
            companiesFailed: input.companiesFailed,
            companiesSkipped: input.companiesSkipped,
            candidatesCreated: input.candidatesCreated,
            candidatesUpdated: input.candidatesUpdated,
            candidatesSkipped: input.candidatesSkipped,
            failures: input.failures,
          }),
        )) as typeof sourceDiscoveryRunRepository.markCompleted,
    );

    const result = await sourceDiscoveryBatchService.executeBatchRun("run_1");

    expect(sourceDiscoveryService.runDiscoveryForCompany).toHaveBeenCalledTimes(1);
    expect(result.companiesConsidered).toBe(1);
  });
});
