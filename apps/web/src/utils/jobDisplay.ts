import type { JobResponse } from "../types/search.js";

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

function humanizeSignal(signal: string): string {
  const overlapMatch = signal.match(/^(?:query|title) overlap: (.+)$/);
  if (overlapMatch) {
    return `Matches on ${overlapMatch[1]}.`;
  }

  const knownPhrases: Record<string, string> = {
    "exact title match": "Strong title match for your query.",
    "entry-level seniority": "Entry-level role aligned with your search.",
    "title indicates engineering role": "Title indicates an engineering role.",
    "title contains software engineer": "Title includes software engineer.",
    "sales role family": "Sales role family.",
    "data role family": "Data role family.",
  };

  if (knownPhrases[signal]) {
    return knownPhrases[signal]!;
  }

  if (signal.includes("role family")) {
    return "Role family aligns with your search.";
  }

  const sentence = signal.charAt(0).toUpperCase() + signal.slice(1);
  return sentence.endsWith(".") ? sentence : `${sentence}.`;
}

export function buildMatchSummary(matchedSignals: string[], penalties: string[]): string {
  if (matchedSignals.includes("exact title match")) {
    return penalties.length > 0
      ? "Strong title match with some caveats."
      : "Strong title match for your query.";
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

  const overlapSignal = matchedSignals.find(
    (signal) => signal.startsWith("query overlap:") || signal.startsWith("title overlap:"),
  );
  if (overlapSignal) {
    const summary = humanizeSignal(overlapSignal).replace(/\.$/, "");
    return penalties.length > 0 ? `${summary}, with some caveats.` : `${summary}.`;
  }

  if (matchedSignals.length > 0) {
    const summary = humanizeSignal(matchedSignals[0]!).replace(/\.$/, "");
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
