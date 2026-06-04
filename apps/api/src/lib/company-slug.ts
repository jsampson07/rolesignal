const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function collapseHyphens(value: string): string {
  return value.replace(/-+/g, "-").replace(/^-+|-+$/g, "");
}

export function normalizeSlugInput(slug: string): string {
  const normalized = slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return collapseHyphens(normalized);
}

export function deriveSlugFromName(name: string): string {
  return normalizeSlugInput(name);
}

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && SLUG_PATTERN.test(slug);
}
