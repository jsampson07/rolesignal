import { GENERIC_SWE_FLOOD_TITLES } from "../__fixtures__/queryBreadthBenchmark.js";
import { generalistFullstackAlignmentSignalLabel } from "../softwareSpecializationAlignment.js";
import type {
  AuditFalsePositive,
  AuditParsedIntentSummary,
  AuditResultItem,
  FalsePositiveCategory,
} from "./auditTypes.js";

type ClassifyFalsePositiveInput = {
  item: AuditResultItem;
  parsedIntentSummary: AuditParsedIntentSummary;
};

function penaltyCategory(penalty: string): FalsePositiveCategory | null {
  if (penalty.startsWith("role family conflict:")) {
    const label = penalty.slice("role family conflict:".length).trim();
    if (label.includes("support") || label.includes("customer success")) {
      return "support_or_customer_success";
    }
    if (label.includes("non-software engineering discipline")) {
      return "non_swe_engineering_discipline";
    }
    return "role_family_conflict";
  }

  if (penalty.startsWith("role specialization conflict:")) {
    return "role_specialization_conflict";
  }

  if (penalty.includes("seniority mismatches") || penalty.includes("mismatches senior query")) {
    return "seniority_mismatch";
  }

  if (penalty.includes("generic software engineering fallback below")) {
    return "generic_swe_flood";
  }

  if (penalty.includes("missing backend specialization alignment")) {
    return "missing_specialization_alignment";
  }

  if (penalty.includes("missing frontend specialization alignment")) {
    return "missing_specialization_alignment";
  }

  if (penalty.includes("missing full-stack specialization alignment")) {
    return "missing_specialization_alignment";
  }

  if (penalty.includes("missing specialization alignment")) {
    return "missing_specialization_alignment";
  }

  if (penalty.includes("experience requirement")) {
    return "experience_requirement_mismatch";
  }

  if (penalty === "missing entry-level seniority and title signals") {
    return "weak_entry_evidence";
  }

  return null;
}

function hasIntentionalGeneralistFullstackAlignment(item: AuditResultItem): boolean {
  return item.matchedSignals.includes(generalistFullstackAlignmentSignalLabel());
}

function isGenericSweFlood(item: AuditResultItem, intent: AuditParsedIntentSummary): boolean {
  if (!intent.requiresSpecializationAlignment) {
    return false;
  }

  if (hasIntentionalGeneralistFullstackAlignment(item)) {
    return false;
  }

  return GENERIC_SWE_FLOOD_TITLES.includes(
    item.title as (typeof GENERIC_SWE_FLOOD_TITLES)[number],
  );
}

function roleFamilyMismatch(item: AuditResultItem, intent: AuditParsedIntentSummary): boolean {
  if (intent.roleFamilyIntent === null || item.roleFamily === null) {
    return false;
  }

  if (intent.roleFamilyIntent === "software_engineering") {
    return item.roleFamily !== "software_engineering";
  }

  return item.roleFamily !== intent.roleFamilyIntent;
}

function seniorityMismatchHeuristic(
  item: AuditResultItem,
  intent: AuditParsedIntentSummary,
): boolean {
  if (intent.wantsEntryLevel && item.seniority !== null) {
    if (["senior", "staff", "principal", "manager", "director"].includes(item.seniority)) {
      return true;
    }
  }

  if (intent.explicitlyWantsSeniorPlus && item.seniority === "entry") {
    return true;
  }

  if (intent.wantsManagement && item.roleFamily !== "engineering_management") {
    return item.roleFamily !== null && item.roleFamily !== "engineering_management";
  }

  return false;
}

function classifyFromPenalties(penalties: readonly string[]): {
  category: FalsePositiveCategory;
  reason: string;
} | null {
  for (const penalty of penalties) {
    const category = penaltyCategory(penalty);
    if (category !== null) {
      return { category, reason: penalty };
    }
  }

  return null;
}

/**
 * Heuristic likely-false-positive classification for audit review.
 * These are audit hints, not ground-truth relevance labels.
 */
export function classifyAuditFalsePositive(
  input: ClassifyFalsePositiveInput,
): AuditFalsePositive | null {
  const { item, parsedIntentSummary } = input;

  const fromPenalties = classifyFromPenalties(item.penalties);
  if (fromPenalties !== null) {
    return {
      rank: item.rank,
      title: item.title,
      category: fromPenalties.category,
      reason: fromPenalties.reason,
    };
  }

  if (isGenericSweFlood(item, parsedIntentSummary)) {
    return {
      rank: item.rank,
      title: item.title,
      category: "generic_swe_flood",
      reason: "generic SWE title surfaced on specialization query",
    };
  }

  if (roleFamilyMismatch(item, parsedIntentSummary)) {
    return {
      rank: item.rank,
      title: item.title,
      category: "unclassified",
      reason: `roleFamily "${item.roleFamily}" may conflict with query roleFamilyIntent "${parsedIntentSummary.roleFamilyIntent}"`,
    };
  }

  if (seniorityMismatchHeuristic(item, parsedIntentSummary)) {
    return {
      rank: item.rank,
      title: item.title,
      category: "seniority_mismatch",
      reason: `seniority "${item.seniority}" may conflict with query seniority intent`,
    };
  }

  return null;
}

export function classifyAuditFalsePositives(
  topK: readonly AuditResultItem[],
  parsedIntentSummary: AuditParsedIntentSummary,
): AuditFalsePositive[] {
  const flagged: AuditFalsePositive[] = [];

  for (const item of topK) {
    const classification = classifyAuditFalsePositive({ item, parsedIntentSummary });
    if (classification !== null) {
      flagged.push(classification);
    }
  }

  return flagged;
}

export function summarizeFalsePositives(
  queryResults: ReadonlyArray<{ falsePositives: readonly AuditFalsePositive[] }>,
): {
  totalFlagged: number;
  byCategory: Partial<Record<FalsePositiveCategory, number>>;
  examples: AuditFalsePositive[];
} {
  const byCategory: Partial<Record<FalsePositiveCategory, number>> = {};
  const examples: AuditFalsePositive[] = [];
  let totalFlagged = 0;

  for (const queryResult of queryResults) {
    for (const falsePositive of queryResult.falsePositives) {
      totalFlagged += 1;
      byCategory[falsePositive.category] = (byCategory[falsePositive.category] ?? 0) + 1;

      if (examples.length < 12) {
        examples.push(falsePositive);
      }
    }
  }

  return { totalFlagged, byCategory, examples };
}
