import { isSoftwareSpecializationIntent } from "./softwareSpecializationAlignment.js";
import type { QueryIntentV2, SearchMatchGroupingMeta } from "./search.types.js";

export type FallbackPlan = {
  fallbackQuery: string;
  matchGrouping: {
    fallbackReason: string;
    fallbackDetail: string;
  };
};

const SPECIALIZATION_LABELS = {
  backend: "backend",
  frontend: "frontend",
  fullstack: "full-stack",
} as const;

function buildEntryLevelSweFallbackPlan(
  specializationLabel: string,
): FallbackPlan {
  return {
    fallbackQuery: "entry level software engineer",
    matchGrouping: {
      fallbackReason: `No strict entry-level ${specializationLabel} matches found.`,
      fallbackDetail:
        "Showing broader entry-level software engineering roles instead.",
    },
  };
}

function buildDataFallbackPlan(intent: QueryIntentV2): FallbackPlan {
  const fallbackQuery = intent.wantsEntryLevel ? "entry level data engineer" : "data engineer";

  return {
    fallbackQuery,
    matchGrouping: {
      fallbackReason: intent.wantsEntryLevel
        ? "No strict entry-level data role matches found."
        : "No strict specialized data role matches found.",
      fallbackDetail: intent.wantsEntryLevel
        ? "Showing broader entry-level data roles instead."
        : "Showing broader data roles instead.",
    },
  };
}

export function isFallbackEligible(intent: QueryIntentV2): boolean {
  if (intent.queryShape !== "compound") {
    return false;
  }

  if (intent.isBroadCategoryQuery) {
    return false;
  }

  if (
    intent.roleFamilyIntent === "software_engineering" &&
    isSoftwareSpecializationIntent(intent.specializationIntent) &&
    intent.specializationAlignmentStrictness === "strict" &&
    intent.wantsEntryLevel
  ) {
    return true;
  }

  if (
    intent.roleFamilyIntent === "data" &&
    intent.hasTitleSpecialization &&
    intent.queryShape === "compound"
  ) {
    return true;
  }

  return false;
}

export function buildFallbackPlan(intent: QueryIntentV2): FallbackPlan | null {
  if (!isFallbackEligible(intent)) {
    return null;
  }

  if (
    intent.roleFamilyIntent === "software_engineering" &&
    isSoftwareSpecializationIntent(intent.specializationIntent)
  ) {
    if (!intent.wantsEntryLevel) {
      return null;
    }

    const specialization = intent.specializationIntent;
    const specializationLabel =
      specialization === "fullstack"
        ? SPECIALIZATION_LABELS.fullstack
        : SPECIALIZATION_LABELS[specialization];

    return buildEntryLevelSweFallbackPlan(specializationLabel);
  }

  if (intent.roleFamilyIntent === "data") {
    return buildDataFallbackPlan(intent);
  }

  return null;
}

export function buildInactiveMatchGrouping(
  strictMatchCount: number,
  relatedMatchCount: number,
): SearchMatchGroupingMeta {
  return {
    strictMatchCount,
    relatedMatchCount,
    fallbackMatchCount: 0,
    fallbackActivated: false,
    fallbackReason: null,
    fallbackDetail: null,
  };
}

export function buildActiveMatchGrouping(
  fallbackMatchCount: number,
  fallbackReason: string,
  fallbackDetail: string,
): SearchMatchGroupingMeta {
  return {
    strictMatchCount: 0,
    relatedMatchCount: 0,
    fallbackMatchCount,
    fallbackActivated: true,
    fallbackReason,
    fallbackDetail,
  };
}
