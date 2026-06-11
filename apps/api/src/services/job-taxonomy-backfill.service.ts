import {
  extractJobTaxonomyFields,
  hasUsableTaxonomySourceText,
  isJobTaxonomyIncomplete,
  jobTaxonomyFieldsEqual,
} from "../job-taxonomy/job-taxonomy-fields.js";
import {
  jobTaxonomyBackfillRepository,
  type JobTaxonomyBackfillRecord,
  type JobTaxonomyBackfillStatusFilter,
} from "../repositories/job-taxonomy-backfill.repository.js";

export const DEFAULT_JOB_TAXONOMY_BACKFILL_BATCH_SIZE = 100;

export type JobTaxonomyBackfillOptions = {
  dryRun?: boolean;
  refresh?: boolean;
  status?: JobTaxonomyBackfillStatusFilter;
  companySlug?: string;
  limit?: number;
  batchSize?: number;
};

export type JobTaxonomyBackfillCounts = {
  scanned: number;
  wouldUpdate: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
};

export type JobTaxonomyBackfillResult = JobTaxonomyBackfillCounts & {
  dryRun: boolean;
  refresh: boolean;
  status: JobTaxonomyBackfillStatusFilter;
  companySlug?: string;
};

export type JobTaxonomyBackfillFailure = {
  jobId: string;
  message: string;
};

function toFailureMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}

function shouldScanJob(
  job: JobTaxonomyBackfillRecord,
  refresh: boolean,
): boolean {
  if (refresh) {
    return true;
  }

  return isJobTaxonomyIncomplete(job);
}

export const jobTaxonomyBackfillService = {
  async backfillJobTaxonomy(
    options?: JobTaxonomyBackfillOptions,
  ): Promise<JobTaxonomyBackfillResult> {
    const dryRun = options?.dryRun ?? false;
    const refresh = options?.refresh ?? false;
    const status = options?.status ?? "open";
    const companySlug = options?.companySlug;
    const limit = options?.limit;
    const batchSize = options?.batchSize ?? DEFAULT_JOB_TAXONOMY_BACKFILL_BATCH_SIZE;

    const counts: JobTaxonomyBackfillCounts = {
      scanned: 0,
      wouldUpdate: 0,
      updated: 0,
      unchanged: 0,
      skipped: 0,
      failed: 0,
    };

    const failures: JobTaxonomyBackfillFailure[] = [];
    let cursor: string | undefined;
    let reachedLimit = false;

    while (!reachedLimit) {
      const remaining =
        limit === undefined ? undefined : Math.max(limit - counts.scanned, 0);

      if (remaining === 0) {
        break;
      }

      const take =
        remaining === undefined ? batchSize : Math.min(batchSize, remaining);

      const jobs = await jobTaxonomyBackfillRepository.findJobsBatch({
        cursor,
        take,
        status,
        companySlug,
        incompleteOnly: !refresh,
      });

      if (jobs.length === 0) {
        break;
      }

      for (const job of jobs) {
        counts.scanned += 1;
        cursor = job.id;

        if (!shouldScanJob(job, refresh)) {
          counts.skipped += 1;
          continue;
        }

        if (!hasUsableTaxonomySourceText(job)) {
          counts.skipped += 1;
          continue;
        }

        try {
          const extracted = extractJobTaxonomyFields({
            title: job.title,
            description: job.description,
          });

          if (jobTaxonomyFieldsEqual(job, extracted)) {
            counts.unchanged += 1;
            continue;
          }

          if (dryRun) {
            counts.wouldUpdate += 1;
            continue;
          }

          await jobTaxonomyBackfillRepository.updateJobTaxonomyFields(
            job.id,
            extracted,
          );
          counts.updated += 1;
        } catch (error) {
          counts.failed += 1;
          failures.push({
            jobId: job.id,
            message: toFailureMessage(error),
          });
        }

        if (limit !== undefined && counts.scanned >= limit) {
          reachedLimit = true;
          break;
        }
      }

      if (jobs.length < take) {
        break;
      }
    }

    if (failures.length > 0) {
      for (const failure of failures) {
        console.error(
          `[backfill:job-taxonomy] failed jobId=${failure.jobId} message=${failure.message}`,
        );
      }
    }

    return {
      dryRun,
      refresh,
      status,
      companySlug,
      ...counts,
    };
  },
};
