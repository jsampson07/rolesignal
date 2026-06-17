/** Normalized title key for fixture corpus dedup and relevance label matching. */
export function normalizeAuditTitle(title: string): string {
  return title.trim().toLowerCase();
}
