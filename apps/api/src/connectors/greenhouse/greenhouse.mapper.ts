import type { NormalizedExternalJob } from "../types.js";
import type { GreenhouseJob, GreenhouseJobsListResponse } from "./greenhouse.types.js";

export type GreenhouseMapResult = {
  jobs: NormalizedExternalJob[];
  rawByExternalJobId: Record<string, unknown>;
};

function toNullableString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  return value;
}

function parseEmploymentType(job: GreenhouseJob): string | null {
  const metadata = job.metadata;
  if (!Array.isArray(metadata)) {
    return null;
  }

  for (const entry of metadata) {
    if (
      entry.name.toLowerCase() === "employment type" &&
      typeof entry.value === "string" &&
      entry.value.trim().length > 0
    ) {
      return entry.value.trim();
    }
  }

  return null;
}

export function mapGreenhouseJob(job: GreenhouseJob): NormalizedExternalJob {
  return {
    externalJobId: String(job.id),
    title: job.title,
    description: toNullableString(job.content),
    location: toNullableString(job.location?.name),
    jobUrl: job.absolute_url ?? "",
    provider: "greenhouse",
    providerUpdatedAt: toNullableString(job.updated_at),
    employmentType: parseEmploymentType(job),
  };
}

export function mapGreenhouseJobsResponse(
  response: GreenhouseJobsListResponse,
): GreenhouseMapResult {
  const jobs = response.jobs.map(mapGreenhouseJob);
  const rawByExternalJobId: Record<string, unknown> = {};

  for (const job of response.jobs) {
    rawByExternalJobId[String(job.id)] = job;
  }

  return { jobs, rawByExternalJobId };
}
