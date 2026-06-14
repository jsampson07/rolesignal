import type { RunSourceDiscoveryResponse } from "../types/source-discovery.js";

export function formatRunDiscoverySuccessMessage(result: RunSourceDiscoveryResponse): string {
  const outcomeCounts = new Map<string, number>();

  for (const candidate of result.candidates) {
    const current = outcomeCounts.get(candidate.outcome) ?? 0;
    outcomeCounts.set(candidate.outcome, current + 1);
  }

  const parts: string[] = ["Scan complete"];

  if (result.candidates.length > 0) {
    const candidateParts: string[] = [];

    const created = outcomeCounts.get("created") ?? 0;
    const updated = outcomeCounts.get("updated") ?? 0;
    const skippedInCandidates = outcomeCounts.get("skipped") ?? 0;

    if (created > 0) {
      candidateParts.push(`${created} created`);
    }

    if (updated > 0) {
      candidateParts.push(`${updated} updated`);
    }

    if (skippedInCandidates > 0) {
      candidateParts.push(`${skippedInCandidates} skipped in candidates`);
    }

    if (candidateParts.length > 0) {
      parts.push(`${result.candidates.length} candidate(s) (${candidateParts.join(", ")})`);
    } else {
      parts.push(`${result.candidates.length} candidate(s)`);
    }
  } else {
    parts.push("no new candidates");
  }

  if (result.skipped.length > 0) {
    parts.push(`${result.skipped.length} skipped`);
  }

  return parts.join(" — ");
}
