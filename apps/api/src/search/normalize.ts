import type { JobForScoring } from "./search.types.js";

const PUNCTUATION_PATTERN = /[.,/()[\]{}:;"'`]+/g;

export function normalizeText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(PUNCTUATION_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildJobSearchText(job: JobForScoring): string {
  const parts = [
    job.title,
    job.description,
    job.roleFamily,
    job.seniority,
    job.location,
  ].filter((part): part is string => Boolean(part));

  return normalizeText(parts.join(" "));
}

export function buildQuerySearchText(query: string): string {
  return normalizeText(query);
}
