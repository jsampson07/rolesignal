import { extractJobSkills } from "../job-taxonomy/extract-job-skills.js";

/** Parse canonical skill names from a normalized search query using the ingestion skill registry. */
export function parseQuerySkills(normalizedQuery: string): string[] {
  if (normalizedQuery.length === 0) {
    return [];
  }

  return extractJobSkills({ title: normalizedQuery, description: null });
}
