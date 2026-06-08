import type { NormalizedExternalJob } from "../types.js";
import type { LeverPosting, LeverPostingsListResponse } from "./lever.types.js";

export type LeverMapResult = {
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

function resolveDescription(job: LeverPosting): string | null {
  const plain = toNullableString(job.descriptionPlain);
  if (plain !== null) {
    return plain;
  }

  return toNullableString(job.description);
}

function resolveJobUrl(job: LeverPosting): string {
  const hosted = toNullableString(job.hostedUrl);
  if (hosted !== null) {
    return hosted;
  }

  return toNullableString(job.applyUrl) ?? "";
}

export function mapLeverJob(job: LeverPosting): NormalizedExternalJob {
  return {
    externalJobId: String(job.id),
    title: job.text,
    description: resolveDescription(job),
    location: toNullableString(job.categories?.location),
    jobUrl: resolveJobUrl(job),
    provider: "lever",
    providerUpdatedAt: null,
    employmentType: toNullableString(job.categories?.commitment),
  };
}

export function mapLeverPostingsResponse(
  response: LeverPostingsListResponse,
): LeverMapResult {
  const jobs = response.map(mapLeverJob);
  const rawByExternalJobId: Record<string, unknown> = {};

  for (const job of response) {
    rawByExternalJobId[String(job.id)] = job;
  }

  return { jobs, rawByExternalJobId };
}
