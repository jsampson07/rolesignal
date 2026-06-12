import type {
  QueryIntentV2,
  RoleFamilyIntent,
  SearchQueryIntentChip,
  SearchQueryIntentMeta,
  SeniorityTarget,
  SpecializationIntent,
} from "./search.types.js";

const ROLE_FAMILY_LABELS: Record<NonNullable<RoleFamilyIntent>, string> = {
  software_engineering: "Software engineering",
  engineering_management: "Engineering management",
  sales: "Sales",
  data: "Data",
};

const SPECIALIZATION_LABELS: Record<NonNullable<SpecializationIntent>, string> = {
  backend: "Backend",
  frontend: "Frontend",
  fullstack: "Full-stack",
  platform: "Platform",
  data: "Data",
  security: "Security",
  ai: "AI",
};

const SENIORITY_LABELS: Record<SeniorityTarget, string> = {
  entry: "Entry-level",
  junior: "Junior",
  associate: "Associate",
  senior: "Senior",
  staff: "Staff",
  principal: "Principal",
  manager: "Manager",
  director: "Director",
};

function roleFamilyChip(roleFamilyIntent: RoleFamilyIntent): SearchQueryIntentChip | null {
  if (roleFamilyIntent === null) {
    return null;
  }

  return {
    value: roleFamilyIntent,
    label: ROLE_FAMILY_LABELS[roleFamilyIntent],
  };
}

function specializationChip(
  specializationIntent: SpecializationIntent,
  roleFamilyIntent: RoleFamilyIntent,
): SearchQueryIntentChip | null {
  if (specializationIntent === null) {
    return null;
  }

  if (roleFamilyIntent !== null && specializationIntent === roleFamilyIntent) {
    return null;
  }

  return {
    value: specializationIntent,
    label: SPECIALIZATION_LABELS[specializationIntent],
  };
}

function seniorityLabel(target: SeniorityTarget, intent: QueryIntentV2): string {
  if (target === "entry" && intent.wantsExplicitNewGrad) {
    return "New grad";
  }

  return SENIORITY_LABELS[target];
}

function seniorityValue(target: SeniorityTarget, intent: QueryIntentV2): string {
  if (target === "entry" && intent.wantsExplicitNewGrad) {
    return "new_grad";
  }

  return target;
}

function seniorityChips(intent: QueryIntentV2): SearchQueryIntentChip[] {
  const seen = new Set<string>();
  const chips: SearchQueryIntentChip[] = [];

  for (const target of intent.explicitSeniorityTargets) {
    const value = seniorityValue(target, intent);
    if (seen.has(value)) {
      continue;
    }

    seen.add(value);
    chips.push({
      value,
      label: seniorityLabel(target, intent),
    });
  }

  if (intent.wantsExplicitNewGrad && !seen.has("new_grad")) {
    chips.push({
      value: "new_grad",
      label: "New grad",
    });
  }

  return chips;
}

function requestedSkillChips(requestedSkills: readonly string[]): SearchQueryIntentChip[] {
  return requestedSkills.map((skill) => ({
    value: skill,
    label: skill,
  }));
}

function hasDisplayableChips(meta: SearchQueryIntentMeta): boolean {
  return (
    meta.roleFamily !== null ||
    meta.specialization !== null ||
    meta.seniority.length > 0 ||
    meta.requestedSkills.length > 0
  );
}

function isSkillOnlySparseIntent(meta: SearchQueryIntentMeta): boolean {
  return (
    meta.roleFamily === null &&
    meta.specialization === null &&
    meta.seniority.length === 0 &&
    meta.requestedSkills.length > 0 &&
    meta.titlePhrase === null &&
    !meta.hasTitleSpecialization
  );
}

/** Map parsed query intent to display-safe search response metadata. */
export function buildSearchQueryIntentMeta(
  intent: QueryIntentV2,
): SearchQueryIntentMeta | undefined {
  const meta: SearchQueryIntentMeta = {
    roleFamily: roleFamilyChip(intent.roleFamilyIntent),
    specialization: specializationChip(intent.specializationIntent, intent.roleFamilyIntent),
    seniority: seniorityChips(intent),
    requestedSkills: requestedSkillChips(intent.requestedSkills),
    titlePhrase: intent.primaryRolePhrase,
    hasTitleSpecialization: intent.hasTitleSpecialization,
  };

  if (!hasDisplayableChips(meta) || isSkillOnlySparseIntent(meta)) {
    return undefined;
  }

  return meta;
}
