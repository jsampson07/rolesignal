export function parseCompanySlugs(raw: string): string[] {
  const seen = new Set<string>();
  const slugs: string[] = [];

  for (const segment of raw.split(",")) {
    const slug = segment.trim();
    if (slug.length === 0 || seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    slugs.push(slug);
  }

  return slugs;
}
