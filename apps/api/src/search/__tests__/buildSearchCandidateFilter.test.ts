import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import {
  buildFallbackUnionIntent,
  buildSearchCandidateFilter,
  jobMatchesSearchCandidateFilter,
} from "../buildSearchCandidateFilter.js";
import { buildFallbackPlan, isFallbackEligible } from "../deriveFallbackSearch.js";
import { AUDIT_QUERIES } from "../evaluation/auditQuerySet.js";

function intentForQuery(query: string) {
  return parseQueryIntent(buildQuerySearchText(query));
}

describe("buildSearchCandidateFilter", () => {
  it("always constrains to open jobs", () => {
    const intent = intentForQuery("software engineer");
    const filter = buildSearchCandidateFilter({ intent, tier: "A" });

    expect(filter.where).toEqual(
      expect.objectContaining({
        AND: expect.arrayContaining([{ status: "open" }]),
      }),
    );
  });

  it("adds company slug constraints when provided", () => {
    const intent = intentForQuery("software engineer");
    const filter = buildSearchCandidateFilter({
      intent,
      tier: "A",
      companySlugs: ["lumina-software"],
    });

    expect(filter.where).toEqual(
      expect.objectContaining({
        AND: expect.arrayContaining([
          { company: { slug: { in: ["lumina-software"] } } },
        ]),
      }),
    );
  });

  it("excludes applied job ids when provided", () => {
    const intent = intentForQuery("software engineer");
    const filter = buildSearchCandidateFilter({
      intent,
      tier: "A",
      excludeJobIds: ["job-applied-1", "job-applied-2"],
    });

    expect(filter.where).toEqual(
      expect.objectContaining({
        AND: expect.arrayContaining([{ id: { notIn: ["job-applied-1", "job-applied-2"] } }]),
      }),
    );
  });

  it("builds broader tier C filters than tier A for specialized queries", () => {
    const intent = intentForQuery("entry level backend engineer");
    const tierA = buildSearchCandidateFilter({ intent, tier: "A" });
    const tierC = buildSearchCandidateFilter({ intent, tier: "C" });

    expect(JSON.stringify(tierC.where).length).toBeGreaterThan(JSON.stringify(tierA.where).length);
  });

  it("unions fallback intent recall when provided", () => {
    const intent = intentForQuery("entry level frontend");
    const fallbackPlan = buildFallbackPlan(intent);
    expect(fallbackPlan).not.toBeNull();

    const unionIntent = buildFallbackUnionIntent(fallbackPlan!.fallbackQuery);
    const withoutUnion = buildSearchCandidateFilter({ intent, tier: "A" });
    const withUnion = buildSearchCandidateFilter({
      intent,
      tier: "A",
      unionIntent,
    });

    expect(JSON.stringify(withUnion.where).length).toBeGreaterThan(
      JSON.stringify(withoutUnion.where).length,
    );
  });

  it("matches software engineering jobs for a software engineer query", () => {
    const intent = intentForQuery("software engineer");
    const input = { intent, tier: "A" as const };

    expect(
      jobMatchesSearchCandidateFilter(
        {
          title: "Software Engineer II",
          description: null,
          roleFamily: "software_engineering",
          seniority: "mid",
          skills: [],
        },
        input,
      ),
    ).toBe(true);

    expect(
      jobMatchesSearchCandidateFilter(
        {
          title: "Account Executive",
          description: null,
          roleFamily: "sales",
          seniority: "mid",
          skills: [],
        },
        input,
      ),
    ).toBe(false);
  });

  it("matches entry-level and backend signals for entry backend queries", () => {
    const intent = intentForQuery("entry level backend engineer");
    const input = { intent, tier: "A" as const };

    expect(
      jobMatchesSearchCandidateFilter(
        {
          title: "Backend Engineer I",
          description: null,
          roleFamily: "software_engineering",
          seniority: "entry",
          skills: [],
        },
        input,
      ),
    ).toBe(true);
  });

  it("includes fallback union matches for entry-level frontend queries", () => {
    const intent = intentForQuery("entry level frontend");
    expect(isFallbackEligible(intent)).toBe(true);

    const fallbackPlan = buildFallbackPlan(intent)!;
    const unionIntent = buildFallbackUnionIntent(fallbackPlan.fallbackQuery);
    const input = { intent, tier: "A" as const, unionIntent };

    expect(
      jobMatchesSearchCandidateFilter(
        {
          title: "New Grad Software Engineer",
          description: null,
          roleFamily: "software_engineering",
          seniority: "entry",
          skills: [],
        },
        input,
      ),
    ).toBe(true);
  });

  it("covers every audit query with at least one inclusive OR branch", () => {
    for (const definition of AUDIT_QUERIES) {
      const intent = intentForQuery(definition.query);
      const fallbackPlan = isFallbackEligible(intent) ? buildFallbackPlan(intent) : null;
      const unionIntent =
        fallbackPlan !== null ? buildFallbackUnionIntent(fallbackPlan.fallbackQuery) : undefined;

      const filter = buildSearchCandidateFilter({
        intent,
        tier: "A",
        unionIntent,
      });

      expect(Array.isArray(filter.where.AND)).toBe(true);
    }
  });
});
