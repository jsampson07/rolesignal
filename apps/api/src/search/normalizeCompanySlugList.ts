import { isValidSlug, normalizeSlugInput } from "../lib/company-slug.js";

export function normalizeCompanySlugList(slugs: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of slugs) {
    const trimmed = raw.trim();
    const slug = normalizeSlugInput(raw);

    if (trimmed.length > 0 && slug.length === 0) {
      throw new Error(
        `Company slug must be a non-empty kebab-case value (letters, numbers, and hyphens): "${raw}"`,
      );
    }

    if (slug.length === 0 || seen.has(slug)) {
      continue;
    }

    if (!isValidSlug(slug)) {
      throw new Error(
        `Company slug must be a non-empty kebab-case value (letters, numbers, and hyphens): "${raw}"`,
      );
    }

    seen.add(slug);
    normalized.push(slug);
  }

  return normalized;
}
