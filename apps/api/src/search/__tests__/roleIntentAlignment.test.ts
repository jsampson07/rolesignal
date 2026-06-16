import { describe, expect, it } from "vitest";

import {
  detectRoleFamilyConflict,
  hasSoftwareEngineeringTitleAlignment,
  roleFamilyConflictPenaltyLabel,
} from "../roleIntentAlignment.js";

describe("hasSoftwareEngineeringTitleAlignment", () => {
  it.each([
    "Software Engineer",
    "Senior Software Engineer",
    "Software Engineer I",
    "New Grad Software Engineer",
    "Backend Engineer I",
    "Backend Engineer",
    "Frontend Engineer",
    "Full Stack Engineer",
    "Site Reliability Engineer",
    "SWE I",
  ])('returns true for "%s"', (title) => {
    expect(hasSoftwareEngineeringTitleAlignment(title)).toBe(true);
  });

  it.each([
    "Customer Success Associate",
    "Customer Support Engineer",
    "Mechanical Engineer",
    "Electrical Engineer",
    "Sales Engineer",
    "Solutions Engineer",
    "Associate Product Manager",
  ])('returns false for "%s"', (title) => {
    expect(hasSoftwareEngineeringTitleAlignment(title)).toBe(false);
  });
});

describe("detectRoleFamilyConflict", () => {
  it.each([
    ["Customer Success Associate", "customer success"],
    ["Customer Support Engineer", "support engineering"],
    ["Technical Support Engineer", "support engineering"],
    ["Mechanical Engineer", "non-software engineering discipline"],
    ["Electrical Engineer", "non-software engineering discipline"],
    ["Sales Engineer", "sales engineering"],
    ["Solutions Engineer", "solutions engineering"],
    ["Associate Product Manager", "product management"],
  ] as const)('detects conflict for "%s"', (title, label) => {
    expect(detectRoleFamilyConflict(title)).toEqual({ label });
    expect(roleFamilyConflictPenaltyLabel({ label })).toBe(
      `role family conflict: ${label}`,
    );
  });

  it.each([
    "Software Engineer",
    "Senior Software Engineer",
    "Backend Engineer I",
    "New Grad Software Engineer",
  ])('returns null for aligned title "%s"', (title) => {
    expect(detectRoleFamilyConflict(title)).toBeNull();
  });
});
