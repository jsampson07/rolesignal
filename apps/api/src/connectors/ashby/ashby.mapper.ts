import type { NormalizedExternalJob } from "../types.js";
import type { AshbyJob, AshbyJobBoardResponse } from "./ashby.types.js";

export type AshbyMapResult = {
  jobs: NormalizedExternalJob[];
  rawByExternalJobId: Record<string, unknown>;
};

function toNullableString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveDescription(job: AshbyJob): string | null {
  const plain = toNullableString(job.descriptionPlain);
  if (plain !== null) {
    return plain;
  }

  return toNullableString(job.descriptionHtml);
}

function resolveJobUrl(job: AshbyJob): string {
  const jobUrl = toNullableString(job.jobUrl);
  if (jobUrl !== null) {
    return jobUrl;
  }

  return toNullableString(job.applyUrl) ?? "";
}

export function mapAshbyJob(job: AshbyJob): NormalizedExternalJob {
  return {
    externalJobId: String(job.id),
    title: job.title,
    description: resolveDescription(job),
    location: toNullableString(job.location),
    jobUrl: resolveJobUrl(job),
    provider: "ashby",
    providerUpdatedAt: toNullableString(job.publishedAt),
    employmentType: toNullableString(job.employmentType),
  };
}

export function mapAshbyJobBoardResponse(response: AshbyJobBoardResponse): AshbyMapResult {
  const jobs = response.jobs.map(mapAshbyJob);
  const rawByExternalJobId: Record<string, unknown> = {};

  for (const job of response.jobs) {
    rawByExternalJobId[String(job.id)] = job;
  }

  return { jobs, rawByExternalJobId };
}
