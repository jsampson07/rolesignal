import { describe, expect, it } from "vitest";

import type { AuditParsedIntentSummary, AuditResultItem } from "../auditTypes.js";
import {
  classifyAuditFalsePositive,
  classifyAuditFalsePositives,
  summarizeFalsePositives,
} from "../classifyAuditFalsePositives.js";

function baseIntent(
  overrides: Partial<AuditParsedIntentSummary> = {},
): AuditParsedIntentSummary {
  return {
    roleFamilyIntent: "software_engineering",
    specializationIntent: null,
    queryShape: "compound",
    wantsEntryLevel: false,
    wantsExplicitNewGrad: false,
    explicitlyWantsSeniorPlus: false,
    wantsManagement: false,
    explicitlyWantsSales: false,
    requiresSpecializationAlignment: false,
    requiresStrictSoftwareEngineeringAlignment: true,
    ...overrides,
  };
}

function resultItem(overrides: Partial<AuditResultItem> & Pick<AuditResultItem, "title">): AuditResultItem {
  return {
    rank: 1,
    roleFamily: "software_engineering",
    seniority: "entry",
    score: 40,
    matchedSignals: [],
    penalties: [],
    ...overrides,
  };
}

describe("classifyAuditFalsePositive", () => {
  it("maps role family conflict penalties to categories", () => {
    const classification = classifyAuditFalsePositive({
      item: resultItem({
        title: "Customer Support Engineer",
        penalties: ["role family conflict: support engineering"],
      }),
      parsedIntentSummary: baseIntent(),
    });

    expect(classification).toMatchObject({
      category: "support_or_customer_success",
      reason: "role family conflict: support engineering",
    });
  });

  it("maps specialization conflict penalties", () => {
    const classification = classifyAuditFalsePositive({
      item: resultItem({
        title: "Data Scientist, New Grad",
        roleFamily: "data",
        penalties: ["role specialization conflict: data science"],
      }),
      parsedIntentSummary: baseIntent({ specializationIntent: "backend" }),
    });

    expect(classification?.category).toBe("role_specialization_conflict");
  });

  it("flags generic SWE titles on specialization queries", () => {
    const classification = classifyAuditFalsePositive({
      item: resultItem({
        title: "Software Engineer Early Career",
        penalties: [],
      }),
      parsedIntentSummary: baseIntent({
        specializationIntent: "backend",
        requiresSpecializationAlignment: true,
      }),
    });

    expect(classification?.category).toBe("generic_swe_flood");
  });

  it("does not flag generic SWE titles intentionally promoted via generalist full-stack alignment", () => {
    const classification = classifyAuditFalsePositive({
      item: resultItem({
        title: "Software Engineer, New Grad",
        matchedSignals: ["generalist full-stack specialization alignment"],
      }),
      parsedIntentSummary: baseIntent({
        specializationIntent: "fullstack",
        requiresSpecializationAlignment: true,
      }),
    });

    expect(classification).toBeNull();
  });

  it("returns null when no heuristic matches", () => {
    const classification = classifyAuditFalsePositive({
      item: resultItem({
        title: "Backend Engineer I",
        matchedSignals: ["backend specialization alignment"],
      }),
      parsedIntentSummary: baseIntent({
        specializationIntent: "backend",
        requiresSpecializationAlignment: true,
      }),
    });

    expect(classification).toBeNull();
  });

  it("classifies multiple top-K items and summarizes counts", () => {
    const intent = baseIntent({
      specializationIntent: "backend",
      requiresSpecializationAlignment: true,
    });
    const topK = [
      resultItem({ rank: 1, title: "Backend Engineer I" }),
      resultItem({
        rank: 2,
        title: "Software Engineer Early Career",
        penalties: [],
      }),
      resultItem({
        rank: 3,
        title: "Customer Support Engineer",
        penalties: ["role family conflict: support engineering"],
      }),
    ];

    const flagged = classifyAuditFalsePositives(topK, intent);
    const summary = summarizeFalsePositives([{ falsePositives: flagged }]);

    expect(flagged).toHaveLength(2);
    expect(summary.totalFlagged).toBe(2);
    expect(summary.byCategory.generic_swe_flood).toBe(1);
    expect(summary.byCategory.support_or_customer_success).toBe(1);
  });
});
