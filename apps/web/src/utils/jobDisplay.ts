import type { JobResponse } from "../types/search.js";
import { humanizeMatchSignal } from "./experienceDisplay.js";

/** Normalized query tokens to hide from overlap display when shown as skill signals. */
const SKILL_OVERLAP_DISPLAY_TOKENS: Record<string, readonly string[]> = {
  C: ["c"],
  "C++": ["c++"],
  "C#": ["c#"],
  Python: ["python"],
  PostgreSQL: ["postgres", "postgresql"],
  ".NET": ["net", "dotnet"],
  "Node.js": ["nodejs", "node"],
  TypeScript: ["typescript"],
  JavaScript: ["javascript"],
  React: ["react"],
  Golang: ["golang"],
};

function parseOverlapTokenList(value: string): string[] {
  return value
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

function getOverlapTokensForRequestedSkill(canonicalSkill: string): string[] {
  const explicitTokens = SKILL_OVERLAP_DISPLAY_TOKENS[canonicalSkill];
  if (explicitTokens) {
    return [...explicitTokens];
  }

  return canonicalSkill
    .toLowerCase()
    .replace(/\./g, " ")
    .replace(/\//g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function collectRequestedSkillOverlapTokens(matchedSignals: readonly string[]): Set<string> {
  const tokens = new Set<string>();

  for (const signal of matchedSignals) {
    const singleSkillMatch = signal.match(/^mentions requested skill: (.+)$/);
    if (singleSkillMatch) {
      for (const token of getOverlapTokensForRequestedSkill(singleSkillMatch[1]!)) {
        tokens.add(token);
      }
      continue;
    }

    const multiSkillMatch = signal.match(/^matches requested skills: (.+)$/);
    if (multiSkillMatch) {
      for (const skill of parseOverlapTokenList(multiSkillMatch[1]!)) {
        for (const token of getOverlapTokensForRequestedSkill(skill)) {
          tokens.add(token);
        }
      }
    }
  }

  return tokens;
}

function filterOverlapTokens(tokens: readonly string[], removeTokens: ReadonlySet<string>): string[] {
  return tokens.filter((token) => !removeTokens.has(token));
}

function buildDedupedOverlapSignal(
  prefix: "query overlap" | "title overlap",
  tokens: readonly string[],
): string | null {
  if (tokens.length === 0) {
    return null;
  }

  return `${prefix}: ${tokens.join(", ")}`;
}

/** Build humanized positive signals with requested skills kept separate from overlap display. */
export function buildPositiveSignalDisplayItems(matchedSignals: readonly string[]): string[] {
  const requestedSkillOverlapTokens = collectRequestedSkillOverlapTokens(matchedSignals);
  const displayItems: string[] = [];

  for (const signal of matchedSignals) {
    const queryOverlapMatch = signal.match(/^query overlap: (.+)$/);
    if (queryOverlapMatch) {
      const dedupedSignal = buildDedupedOverlapSignal(
        "query overlap",
        filterOverlapTokens(
          parseOverlapTokenList(queryOverlapMatch[1]!),
          requestedSkillOverlapTokens,
        ),
      );
      if (dedupedSignal) {
        displayItems.push(humanizeMatchSignal(dedupedSignal));
      }
      continue;
    }

    const titleOverlapMatch = signal.match(/^title overlap: (.+)$/);
    if (titleOverlapMatch) {
      const dedupedSignal = buildDedupedOverlapSignal(
        "title overlap",
        filterOverlapTokens(
          parseOverlapTokenList(titleOverlapMatch[1]!),
          requestedSkillOverlapTokens,
        ),
      );
      if (dedupedSignal) {
        displayItems.push(humanizeMatchSignal(dedupedSignal));
      }
      continue;
    }

    displayItems.push(humanizeMatchSignal(signal));
  }

  return displayItems;
}

const NEW_DAYS = 7;
const VERIFIED_DAYS = 3;

const ROLE_FAMILY_LABELS: Record<string, string> = {
  software_engineering: "Software engineering",
  engineering_management: "Engineering management",
  sales: "Sales",
  data: "Data",
  product: "Product",
};

const SENIORITY_LABELS: Record<string, string> = {
  entry: "Entry",
  mid: "Mid-level",
  senior: "Senior",
  staff: "Staff",
  principal: "Principal",
  manager: "Manager",
  director: "Director",
};

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  internship: "Internship",
};

export type JobFreshnessBadge = {
  label: string;
  variant: "closed" | "new" | "verified" | "open";
};

function daysSince(isoDate: string): number {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return Number.POSITIVE_INFINITY;
  }

  const diffMs = Date.now() - date.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function humanizeRoleFamily(value: string | null): string | null {
  if (value === null || value.length === 0) {
    return null;
  }

  return ROLE_FAMILY_LABELS[value] ?? value.replaceAll("_", " ");
}

export function humanizeSeniority(value: string | null): string | null {
  if (value === null || value.length === 0) {
    return null;
  }

  return SENIORITY_LABELS[value] ?? value.replaceAll("_", " ");
}

export function humanizeEmploymentType(value: string | null): string | null {
  if (value === null || value.length === 0) {
    return null;
  }

  return EMPLOYMENT_TYPE_LABELS[value] ?? value.replaceAll("_", " ");
}

export function getJobFreshnessBadge(job: JobResponse): JobFreshnessBadge | null {
  const status = job.status.toLowerCase();

  if (status === "closed") {
    return { label: "Closed", variant: "closed" };
  }

  if (daysSince(job.firstSeenAt) <= NEW_DAYS) {
    return { label: "New", variant: "new" };
  }

  if (daysSince(job.lastSeenAt) <= VERIFIED_DAYS) {
    return { label: "Recently verified", variant: "verified" };
  }

  if (status === "open") {
    return { label: "Open", variant: "open" };
  }

  return null;
}

export function jobFreshnessClassName(variant: JobFreshnessBadge["variant"]): string {
  return `job-badge job-badge--${variant}`;
}

export function buildMatchSummary(matchedSignals: string[], penalties: string[]): string {
  if (
    matchedSignals.includes("exact full title match") ||
    matchedSignals.includes("exact title match")
  ) {
    return penalties.length > 0
      ? "Strong title match with some caveats."
      : "Strong title match for your query.";
  }

  if (matchedSignals.includes("near-exact full title prefix match")) {
    return penalties.length > 0
      ? "Strong full-title match with some caveats."
      : "Strong full-title match for your query.";
  }

  if (matchedSignals.includes("entry-level seniority")) {
    return penalties.length > 0
      ? "Entry-level role aligned with your search, with some caveats."
      : "Entry-level role aligned with your search.";
  }

  if (
    matchedSignals.some(
      (signal) =>
        signal.includes("role family") ||
        signal.includes("engineering role") ||
        signal.includes("software engineer"),
    )
  ) {
    return penalties.length > 0
      ? "Role family aligns with your search, with some caveats."
      : "Role family aligns with your search.";
  }

  const displayItems = buildPositiveSignalDisplayItems(matchedSignals);
  const overlapSummary = displayItems.find((item) => item.startsWith("Matches on "));
  if (overlapSummary) {
    const summary = overlapSummary.replace(/\.$/, "");
    return penalties.length > 0 ? `${summary}, with some caveats.` : `${summary}.`;
  }

  if (displayItems.length > 0) {
    const summary = displayItems[0]!.replace(/\.$/, "");
    return penalties.length > 0 ? `${summary} Some caveats apply.` : `${summary}`;
  }

  if (penalties.length > 0) {
    return "Possible match with some caveats.";
  }

  return "Relevant match for your search.";
}

export function formatCompanyLocation(companyName: string, location: string | null): string {
  if (location === null || location.length === 0) {
    return companyName;
  }

  return `${companyName} · ${location}`;
}

export function formatRoleContext(roleFamily: string | null, seniority: string | null): string | null {
  const parts = [humanizeSeniority(seniority), humanizeRoleFamily(roleFamily)].filter(
    (value): value is string => value !== null,
  );

  if (parts.length === 0) {
    return null;
  }

  return parts.join(" · ");
}
