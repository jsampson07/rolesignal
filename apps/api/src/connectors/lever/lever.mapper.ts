import type { NormalizedExternalJob } from "../types.js";
import type {
  LeverPosting,
  LeverPostingList,
  LeverPostingsListResponse,
} from "./lever.types.js";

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

function stripHtmlListContent(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li[^>]*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatListSection(list: LeverPostingList): string | null {
  const content = toNullableString(list.content ?? undefined);
  if (content === null) {
    return null;
  }

  const plainContent = stripHtmlListContent(content);
  if (plainContent.length === 0) {
    return null;
  }

  const label = toNullableString(list.text ?? undefined);
  if (label !== null) {
    return `${label}\n${plainContent}`;
  }

  return plainContent;
}

function appendListsToDescription(
  base: string | null,
  lists: LeverPostingList[] | null | undefined,
): string | null {
  if (lists === null || lists === undefined || lists.length === 0) {
    return base;
  }

  const sections = lists
    .map((list) => formatListSection(list))
    .filter((section): section is string => section !== null);

  if (sections.length === 0) {
    return base;
  }

  const listsText = sections.join("\n\n");
  if (base === null) {
    return listsText;
  }

  return `${base}\n\n${listsText}`;
}

function resolveDescription(job: LeverPosting): string | null {
  const plain = toNullableString(job.descriptionPlain);
  const base = plain ?? toNullableString(job.description);

  return appendListsToDescription(base, job.lists);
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
