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

const INTERNAL_DISPLAY_SIGNAL_PATTERNS = [
  /^ordered title token coverage \(/,
  /^full query title token coverage \(/,
  /^category overlap: /,
  /^contiguous title phrase match$/,
  /^backend engineer role family alignment$/,
] as const;

function hasStrongTitleMatchSignal(matchedSignals: readonly string[]): boolean {
  return (
    matchedSignals.includes("exact title match") ||
    matchedSignals.includes("exact full title match") ||
    matchedSignals.includes("near-exact full title prefix match") ||
    matchedSignals.includes("near-exact title prefix match") ||
    matchedSignals.includes("base role title match")
  );
}

function getSummarySuppressedSignals(matchedSignals: readonly string[]): Set<string> {
  const suppressed = new Set<string>();

  if (matchedSignals.includes("exact full title match")) {
    suppressed.add("exact full title match");
    suppressed.add("near-exact full title prefix match");
    suppressed.add("contiguous title phrase match");
    suppressed.add("software engineering role family");
    suppressed.add("title contains software engineer");
    for (const signal of matchedSignals) {
      if (signal.startsWith("query overlap:") || signal.startsWith("title overlap:")) {
        suppressed.add(signal);
      }
      if (signal.startsWith("title contains ")) {
        suppressed.add(signal);
      }
    }
  } else if (matchedSignals.includes("exact title match")) {
    suppressed.add("exact title match");
    suppressed.add("software engineering role family");
    suppressed.add("title contains software engineer");
    for (const signal of matchedSignals) {
      if (signal.startsWith("query overlap:") || signal.startsWith("title overlap:")) {
        suppressed.add(signal);
      }
      if (signal.startsWith("title contains ")) {
        suppressed.add(signal);
      }
    }
  } else if (matchedSignals.includes("near-exact full title prefix match")) {
    suppressed.add("near-exact full title prefix match");
  } else if (matchedSignals.includes("near-exact title prefix match")) {
    suppressed.add("near-exact title prefix match");
  } else if (matchedSignals.includes("base role title match")) {
    suppressed.add("base role title match");
  }

  if (matchedSignals.includes("entry-level seniority")) {
    suppressed.add("entry-level seniority");
    for (const signal of matchedSignals) {
      if (
        signal.startsWith("explicit entry title:") ||
        signal.startsWith("inferred entry title:")
      ) {
        suppressed.add(signal);
      }
    }
  }

  return suppressed;
}

function shouldHideInternalDisplaySignal(signal: string): boolean {
  return INTERNAL_DISPLAY_SIGNAL_PATTERNS.some((pattern) => pattern.test(signal));
}

function getSignalDisplayOrder(signal: string): number {
  if (
    signal.startsWith("mentions requested skill:") ||
    signal.startsWith("matches requested skills:")
  ) {
    return 1;
  }

  if (
    signal.startsWith("explicit entry title:") ||
    signal.startsWith("inferred entry title:")
  ) {
    return 2;
  }

  if (signal.includes("seniority matches")) {
    return 3;
  }

  if (signal.startsWith("experience requirement aligns")) {
    return 4;
  }

  if (signal === "entry-level seniority") {
    return 5;
  }

  if (
    signal === "exact full title match" ||
    signal === "exact title match" ||
    signal === "near-exact full title prefix match" ||
    signal === "near-exact title prefix match" ||
    signal === "base role title match"
  ) {
    return 6;
  }

  if (signal.startsWith("query overlap:") || signal.startsWith("title overlap:")) {
    return 7;
  }

  if (
    signal.includes("role family") ||
    signal.includes("title indicates") ||
    signal.startsWith("title contains ")
  ) {
    return 8;
  }

  return 9;
}

function isBroadQueryMatch(matchedSignals: readonly string[]): boolean {
  if (hasStrongTitleMatchSignal(matchedSignals)) {
    return false;
  }

  if (matchedSignals.some((signal) => signal.startsWith("query overlap:"))) {
    return false;
  }

  const hasTokenCoverage = matchedSignals.some(
    (signal) =>
      signal.startsWith("ordered title token coverage") ||
      signal.startsWith("full query title token coverage"),
  );
  const hasCategoryOverlap = matchedSignals.some((signal) =>
    signal.startsWith("category overlap:"),
  );
  const hasTitleOverlap = matchedSignals.some((signal) => signal.startsWith("title overlap:"));

  return (hasTokenCoverage || hasCategoryOverlap) && hasTitleOverlap;
}

function appendCaveats(summary: string, penalties: readonly string[]): string {
  if (penalties.length === 0) {
    return summary.endsWith(".") ? summary : `${summary}.`;
  }

  const base = summary.replace(/\.$/, "");
  return `${base}, with some caveats.`;
}

function buildRawDisplaySignals(matchedSignals: readonly string[]): string[] {
  const requestedSkillOverlapTokens = collectRequestedSkillOverlapTokens(matchedSignals);
  const rawDisplaySignals: string[] = [];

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
        rawDisplaySignals.push(dedupedSignal);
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
        rawDisplaySignals.push(dedupedSignal);
      }
      continue;
    }

    rawDisplaySignals.push(signal);
  }

  return rawDisplaySignals;
}

/** Build humanized positive signals with requested skills kept separate from overlap display. */
export function buildPositiveSignalDisplayItems(matchedSignals: readonly string[]): string[] {
  const summarySuppressed = getSummarySuppressedSignals(matchedSignals);
  const rawDisplaySignals = buildRawDisplaySignals(matchedSignals)
    .filter((signal) => !shouldHideInternalDisplaySignal(signal))
    .filter((signal) => !summarySuppressed.has(signal))
    .sort((left, right) => getSignalDisplayOrder(left) - getSignalDisplayOrder(right));

  const seen = new Set<string>();
  const displayItems: string[] = [];

  for (const signal of rawDisplaySignals) {
    const humanized = humanizeMatchSignal(signal);
    if (seen.has(humanized)) {
      continue;
    }

    seen.add(humanized);
    displayItems.push(humanized);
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
  if (matchedSignals.includes("exact full title match")) {
    return appendCaveats("Strong full-title match for your query", penalties);
  }

  if (matchedSignals.includes("exact base role phrase match without query specialization")) {
    return appendCaveats("Matches the software engineer role, but not the specialization in your query", penalties);
  }

  if (matchedSignals.includes("exact title match")) {
    return appendCaveats("Strong title match for your query", penalties);
  }

  if (matchedSignals.includes("near-exact full title prefix match")) {
    return appendCaveats("Strong full-title match for your query", penalties);
  }

  if (matchedSignals.includes("near-exact title prefix match")) {
    return appendCaveats("Close title match for your query", penalties);
  }

  if (matchedSignals.includes("base role title match")) {
    return appendCaveats("Matches the core role from your query", penalties);
  }

  const hasEntryTitleEvidence = matchedSignals.some(
    (signal) =>
      signal.startsWith("explicit entry title:") || signal.startsWith("inferred entry title:"),
  );

  if (matchedSignals.includes("entry-level seniority") && hasEntryTitleEvidence) {
    return appendCaveats("Entry-level role with matching title signals", penalties);
  }

  if (matchedSignals.includes("entry-level seniority")) {
    return appendCaveats("Entry-level role aligned with your search", penalties);
  }

  if (isBroadQueryMatch(matchedSignals)) {
    return appendCaveats("Possible match on a broad search — review details", penalties);
  }

  if (
    matchedSignals.some(
      (signal) =>
        signal.includes("role family") ||
        signal.includes("engineering role") ||
        signal.includes("software engineer"),
    )
  ) {
    return appendCaveats("Role family aligns with your search", penalties);
  }

  const displayItems = buildPositiveSignalDisplayItems(matchedSignals);
  const overlapSummary = displayItems.find((item) => item.startsWith("Matches on "));
  if (overlapSummary) {
    const summary = overlapSummary.replace(/\.$/, "");
    return appendCaveats(summary, penalties);
  }

  const skillSummary = displayItems.find(
    (item) =>
      item.startsWith("Mentions requested skill:") || item.startsWith("Matches requested skills:"),
  );
  if (skillSummary) {
    return appendCaveats(skillSummary.replace(/\.$/, ""), penalties);
  }

  if (displayItems.length > 0) {
    return appendCaveats(displayItems[0]!.replace(/\.$/, ""), penalties);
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
