import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/job-taxonomy-backfill.repository.js", () => ({
  jobTaxonomyBackfillRepository: {
    findJobsBatch: vi.fn(),
    updateJobTaxonomyFields: vi.fn(),
  },
}));

import { jobTaxonomyBackfillRepository } from "../../repositories/job-taxonomy-backfill.repository.js";
import { jobTaxonomyBackfillService } from "../job-taxonomy-backfill.service.js";

const incompleteJob = {
  id: "job_1",
  title: "Full Stack Engineer",
  description:
    "3+ years of professional software engineering experience required. Build with TypeScript and React.",
  skills: [],
  experienceMinYears: null,
  experienceMaxYears: null,
  experienceRequirementText: null,
  experienceConfidence: null,
};

const completeJob = {
  id: "job_2",
  title: "Full Stack Engineer",
  description:
    "3+ years of professional software engineering experience required. Build with TypeScript and React.",
  skills: ["React", "TypeScript"],
  experienceMinYears: 3,
  experienceMaxYears: null,
  experienceRequirementText:
    "3+ years of professional software engineering experience",
  experienceConfidence: "high",
};

describe("jobTaxonomyBackfillService.backfillJobTaxonomy", () => {
  beforeEach(() => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockReset();
    vi.mocked(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).mockReset();
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValue([]);
    vi.mocked(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).mockResolvedValue(
      completeJob as never,
    );
  });

  it("dry-run reports wouldUpdate without writing", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      incompleteJob,
    ]);

    const result = await jobTaxonomyBackfillService.backfillJobTaxonomy({
      dryRun: true,
    });

    expect(result).toMatchObject({
      dryRun: true,
      refresh: false,
      status: "open",
      scanned: 1,
      wouldUpdate: 1,
      updated: 0,
      unchanged: 0,
      skipped: 0,
      failed: 0,
    });
    expect(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).not.toHaveBeenCalled();
  });

  it("live run updates jobs when extracted taxonomy differs", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      incompleteJob,
    ]);

    const result = await jobTaxonomyBackfillService.backfillJobTaxonomy();

    expect(result).toMatchObject({
      dryRun: false,
      scanned: 1,
      wouldUpdate: 0,
      updated: 1,
      unchanged: 0,
      skipped: 0,
      failed: 0,
    });
    expect(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).toHaveBeenCalledWith(
      "job_1",
      expect.objectContaining({
        skills: expect.arrayContaining(["React", "TypeScript"]),
        experienceMinYears: 3,
        experienceConfidence: "high",
      }),
    );
  });

  it("skips unchanged jobs without writing", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      completeJob,
    ]);

    const result = await jobTaxonomyBackfillService.backfillJobTaxonomy({
      refresh: true,
    });

    expect(result).toMatchObject({
      scanned: 1,
      wouldUpdate: 0,
      updated: 0,
      unchanged: 1,
      skipped: 0,
      failed: 0,
    });
    expect(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).not.toHaveBeenCalled();
  });

  it("is idempotent on a second live run", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch)
      .mockResolvedValueOnce([incompleteJob])
      .mockResolvedValueOnce([completeJob]);

    const firstRun = await jobTaxonomyBackfillService.backfillJobTaxonomy();
    const secondRun = await jobTaxonomyBackfillService.backfillJobTaxonomy({
      refresh: true,
    });

    expect(firstRun.updated).toBe(1);
    expect(secondRun).toMatchObject({
      scanned: 1,
      updated: 0,
      unchanged: 1,
      failed: 0,
    });
  });

  it("refresh mode scans complete jobs in scope", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      completeJob,
    ]);

    await jobTaxonomyBackfillService.backfillJobTaxonomy({
      refresh: true,
      dryRun: true,
    });

    expect(jobTaxonomyBackfillRepository.findJobsBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        incompleteOnly: false,
      }),
    );
  });

  it("default mode requests incomplete jobs only", async () => {
    await jobTaxonomyBackfillService.backfillJobTaxonomy({ dryRun: true });

    expect(jobTaxonomyBackfillRepository.findJobsBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "open",
        incompleteOnly: true,
      }),
    );
  });

  it("continues after per-job failures and reports failed count", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      incompleteJob,
      {
        ...incompleteJob,
        id: "job_2",
        title: "Backend Engineer",
      },
    ]);
    vi.mocked(jobTaxonomyBackfillRepository.updateJobTaxonomyFields)
      .mockRejectedValueOnce(new Error("write failed"))
      .mockResolvedValueOnce(completeJob as never);

    const result = await jobTaxonomyBackfillService.backfillJobTaxonomy();

    expect(result).toMatchObject({
      scanned: 2,
      updated: 1,
      failed: 1,
    });
    expect(jobTaxonomyBackfillRepository.updateJobTaxonomyFields).toHaveBeenCalledTimes(2);
  });

  it("skips jobs without usable title or description text", async () => {
    vi.mocked(jobTaxonomyBackfillRepository.findJobsBatch).mockResolvedValueOnce([
      {
        ...incompleteJob,
        id: "job_blank",
        title: "   ",
        description: "   ",
      },
    ]);

    const result = await jobTaxonomyBackfillService.backfillJobTaxonomy({
      refresh: true,
      dryRun: true,
    });

    expect(result).toMatchObject({
      scanned: 1,
      skipped: 1,
      wouldUpdate: 0,
      failed: 0,
    });
  });
});
