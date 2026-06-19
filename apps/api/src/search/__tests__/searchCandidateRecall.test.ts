import { describe, expect, it } from "vitest";

import { GOLDEN_SEARCH_CASES } from "../__fixtures__/goldenSearchCases.js";
import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import {
  buildFallbackUnionIntent,
  jobMatchesSearchCandidateFilter,
} from "../buildSearchCandidateFilter.js";
import { buildFallbackPlan, isFallbackEligible } from "../deriveFallbackSearch.js";
import { AUDIT_QUERIES } from "../evaluation/auditQuerySet.js";
import type { BuildSearchCandidateFilterInput } from "../searchCandidate.types.js";

function buildFilterInput(query: string): BuildSearchCandidateFilterInput {
  const intent = parseQueryIntent(buildQuerySearchText(query));
  const fallbackPlan = isFallbackEligible(intent) ? buildFallbackPlan(intent) : null;

  return {
    intent,
    tier: "C",
    unionIntent:
      fallbackPlan !== null ? buildFallbackUnionIntent(fallbackPlan.fallbackQuery) : undefined,
  };
}

describe("search candidate recall", () => {
  it("includes every golden mustInclude job at tier C", () => {
    const misses: string[] = [];

    for (const testCase of GOLDEN_SEARCH_CASES) {
      const filterInput = buildFilterInput(testCase.query);

      for (const title of testCase.expectations.mustInclude) {
        const fixture = testCase.jobs.find((job) => job.title === title);
        expect(fixture, `${testCase.id}: missing fixture for "${title}"`).toBeDefined();

        const included = jobMatchesSearchCandidateFilter(
          {
            title: fixture!.title,
            description: fixture!.description ?? null,
            roleFamily: fixture!.roleFamily,
            seniority: fixture!.seniority,
            skills: fixture!.skills ?? [],
          },
          filterInput,
        );

        if (!included) {
          misses.push(`${testCase.id} -> "${title}"`);
        }
      }
    }

    expect(misses, `mustInclude jobs excluded by candidate filter: ${misses.join(", ")}`).toEqual(
      [],
    );
  });

  it("includes representative audit query titles at tier C", () => {
    const representativeTitles = [
      { query: "entry level software engineer", title: "New Grad Software Engineer" },
      { query: "backend engineer", title: "Backend Engineer" },
      { query: "frontend engineer", title: "Frontend Engineer" },
      { query: "sales engineer", title: "Sales Engineer" },
      { query: "data scientist new grad", title: "Data Scientist" },
      { query: "engineering manager", title: "Engineering Manager" },
    ] as const;

    for (const { query, title } of representativeTitles) {
      const filterInput = buildFilterInput(query);

      expect(
        jobMatchesSearchCandidateFilter(
          {
            title,
            description: null,
            roleFamily: null,
            seniority: null,
            skills: [],
          },
          filterInput,
        ),
        `expected "${title}" to match filter for "${query}"`,
      ).toBe(true);
    }
  });

  it("builds fallback union filters for every fallback-eligible audit query", () => {
    for (const definition of AUDIT_QUERIES) {
      const intent = parseQueryIntent(buildQuerySearchText(definition.query));
      if (!isFallbackEligible(intent)) {
        continue;
      }

      const fallbackPlan = buildFallbackPlan(intent);
      expect(fallbackPlan, `${definition.id} should have a fallback plan`).not.toBeNull();

      const unionIntent = buildFallbackUnionIntent(fallbackPlan!.fallbackQuery);
      expect(
        jobMatchesSearchCandidateFilter(
          {
            title: "New Grad Software Engineer",
            description: null,
            roleFamily: "software_engineering",
            seniority: "entry",
            skills: [],
          },
          { intent, tier: "C", unionIntent },
        ),
      ).toBe(true);
    }
  });
});
