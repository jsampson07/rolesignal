import type { SearchQueryIntentMeta } from "../types/search.js";

export type SearchIntentDisplayChip = {
  category: "roleFamily" | "specialization" | "seniority" | "skill";
  value: string;
  label: string;
};

export function shouldShowSearchQueryIntent(
  queryIntent: SearchQueryIntentMeta | undefined,
): queryIntent is SearchQueryIntentMeta {
  return queryIntent !== undefined;
}

export function buildSearchIntentChips(
  queryIntent: SearchQueryIntentMeta,
): SearchIntentDisplayChip[] {
  const chips: SearchIntentDisplayChip[] = [];

  if (queryIntent.roleFamily !== null) {
    chips.push({
      category: "roleFamily",
      value: queryIntent.roleFamily.value,
      label: queryIntent.roleFamily.label,
    });
  }

  if (queryIntent.specialization !== null) {
    chips.push({
      category: "specialization",
      value: queryIntent.specialization.value,
      label: queryIntent.specialization.label,
    });
  }

  for (const seniority of queryIntent.seniority) {
    chips.push({
      category: "seniority",
      value: seniority.value,
      label: seniority.label,
    });
  }

  for (const skill of queryIntent.requestedSkills) {
    chips.push({
      category: "skill",
      value: skill.value,
      label: skill.label,
    });
  }

  return chips;
}
