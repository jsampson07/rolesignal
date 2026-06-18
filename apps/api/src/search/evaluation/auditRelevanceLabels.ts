import type { RelevanceGrade } from "./auditTypes.js";
import { normalizeAuditTitle } from "./normalizeAuditTitle.js";

export type JobRelevanceLabel = {
  title: string;
  relevance: RelevanceGrade;
  reason: string;
};

export type QueryRelevanceLabelSet = {
  /** Must match AuditQueryDefinition.id from auditQuerySet.ts */
  queryId: string;
  labels: readonly JobRelevanceLabel[];
};

export const LABELED_BENCHMARK_QUERY_IDS = [
  "data-scientist-new-grad",
  "entry-level-swe",
  "new-grad-swe",
  "entry-level-backend",
  "entry-level-backend-engineer",
  "entry-level-fullstack",
  "entry-level-frontend",
  "fullstack",
  "full-stack-engineer",
  "sales-engineer",
  "solutions-engineer",
  "engineering-manager",
] as const;

export type LabeledBenchmarkQueryId = (typeof LABELED_BENCHMARK_QUERY_IDS)[number];

/**
 * Human relevance judgments for the fixture corpus audit benchmark.
 * Labels intentionally cover expected top-15 fixture results per query.
 * Unlabeled top-K titles are treated as not relevant during metric computation.
 */
export const AUDIT_RELEVANCE_LABELS: readonly QueryRelevanceLabelSet[] = [
  {
    queryId: "data-scientist-new-grad",
    labels: [
      {
        title: "Data Scientist, New Grad",
        relevance: 2,
        reason: "exact data-science new-grad title; matches role family and seniority intent",
      },
      {
        title: "Data Engineer, New Grad",
        relevance: 1,
        reason: "adjacent data-role new-grad title; acceptable but not exact scientist match",
      },
      {
        title: "Data Engineer I",
        relevance: 1,
        reason: "adjacent entry data-engineering role; related to data-science intent",
      },
      {
        title: "Data Analyst",
        relevance: 0,
        reason: "analyst role is not data-scientist intent despite shared data family",
      },
    ],
  },
  {
    queryId: "entry-level-swe",
    labels: [
      {
        title: "Entry Level Software Engineer",
        relevance: 2,
        reason: "exact entry-level software-engineering title",
      },
      {
        title: "Early Career Software Engineer",
        relevance: 1,
        reason: "explicit early-career software-engineering title",
      },
      {
        title: "Full Stack Software Engineer, Early Career",
        relevance: 1,
        reason: "entry software-engineering title with full-stack specialization",
      },
      {
        title: "Graduate Software Engineer",
        relevance: 1,
        reason: "graduate software-engineering entry title",
      },
      {
        title: "New Grad Software Engineer",
        relevance: 1,
        reason: "new-grad software-engineering title satisfies entry-level SWE intent",
      },
      {
        title: "Software Engineer Early Career",
        relevance: 1,
        reason: "early-career software-engineering title",
      },
      {
        title: "Software Engineer, New Grad",
        relevance: 1,
        reason: "new-grad software-engineering title",
      },
      {
        title: "Software Engineering, New Grad",
        relevance: 1,
        reason: "new-grad software-engineering title variant",
      },
      {
        title: "University Graduate Software Engineer",
        relevance: 1,
        reason: "university-graduate software-engineering entry title",
      },
      {
        title: "Associate Software Engineer",
        relevance: 1,
        reason: "associate software-engineering title with entry seniority",
      },
      {
        title: "Frontend Engineer - New Grad",
        relevance: 1,
        reason: "entry software-engineering title; specialization is acceptable under broad entry SWE",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 1,
        reason: "junior software-engineering title; acceptable under broad entry SWE",
      },
      {
        title: "Technology Analyst, Campus",
        relevance: 1,
        reason: "campus software-engineering analyst program title",
      },
      {
        title: "Software Engineer I",
        relevance: 1,
        reason: "entry software-engineering level title",
      },
      {
        title: "Engineer I",
        relevance: 1,
        reason: "ambiguous title with software-engineering corroboration in fixture corpus",
      },
    ],
  },
  {
    queryId: "new-grad-swe",
    labels: [
      {
        title: "New Grad Software Engineer",
        relevance: 2,
        reason: "exact new-grad software-engineering title",
      },
      {
        title: "Software Engineer, New Grad",
        relevance: 2,
        reason: "explicit new-grad software-engineering title",
      },
      {
        title: "Software Engineering, New Grad",
        relevance: 2,
        reason: "explicit new-grad software-engineering title variant",
      },
      {
        title: "Frontend Engineer - New Grad",
        relevance: 1,
        reason: "new-grad software-engineering title with frontend specialization",
      },
      {
        title: "Graduate Software Engineer",
        relevance: 1,
        reason: "graduate software-engineering title aligned with new-grad intent",
      },
      {
        title: "University Graduate Software Engineer",
        relevance: 1,
        reason: "university-graduate software-engineering title aligned with new-grad intent",
      },
      {
        title: "Early Career Software Engineer",
        relevance: 1,
        reason: "early-career software-engineering title acceptable for new-grad intent",
      },
      {
        title: "Entry Level Software Engineer",
        relevance: 1,
        reason: "entry software-engineering title acceptable for new-grad intent",
      },
      {
        title: "Full Stack Software Engineer, Early Career",
        relevance: 1,
        reason: "early-career software-engineering title acceptable for new-grad intent",
      },
      {
        title: "Software Engineer Early Career",
        relevance: 1,
        reason: "early-career software-engineering title acceptable for new-grad intent",
      },
      {
        title: "Associate Software Engineer",
        relevance: 1,
        reason: "associate software-engineering title with entry seniority",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 1,
        reason: "junior software-engineering title acceptable for new-grad intent",
      },
      {
        title: "Technology Analyst, Campus",
        relevance: 1,
        reason: "campus software-engineering program title acceptable for new-grad intent",
      },
      {
        title: "Software Engineer I",
        relevance: 1,
        reason: "entry software-engineering level title",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 1,
        reason: "new-grad full-stack software-engineering title",
      },
    ],
  },
  {
    queryId: "entry-level-backend",
    labels: [
      {
        title: "Platform Engineer I",
        relevance: 0,
        reason: "platform engineering title lacks backend specialization alignment",
      },
      {
        title: "Backend Developer",
        relevance: 1,
        reason: "backend-focused entry software-engineering title",
      },
      {
        title: "Junior Backend Engineer",
        relevance: 2,
        reason: "explicit junior backend software-engineering title",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 0,
        reason: "full-stack title does not satisfy backend-only specialization intent",
      },
      {
        title: "Backend Engineer I",
        relevance: 2,
        reason: "explicit backend software-engineering entry title",
      },
    ],
  },
  {
    queryId: "entry-level-backend-engineer",
    labels: [
      {
        title: "Platform Engineer I",
        relevance: 0,
        reason: "platform engineering title lacks backend specialization alignment",
      },
      {
        title: "Backend Developer",
        relevance: 1,
        reason: "backend-focused entry software-engineering title",
      },
      {
        title: "Junior Backend Engineer",
        relevance: 2,
        reason: "explicit junior backend software-engineering title",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 0,
        reason: "full-stack title does not satisfy backend-only specialization intent",
      },
      {
        title: "Backend Engineer I",
        relevance: 2,
        reason: "explicit backend software-engineering entry title",
      },
    ],
  },
  {
    queryId: "entry-level-fullstack",
    labels: [
      {
        title: "Full Stack Software Engineer, Early Career",
        relevance: 2,
        reason:
          "explicit entry full-stack software-engineering title; primary match for entry full-stack intent",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 2,
        reason:
          "explicit entry full-stack software-engineering title; primary match for entry full-stack intent",
      },
      {
        title: "New Grad Software Engineer",
        relevance: 1,
        reason:
          "generalist entry software-engineering title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Software Engineer I",
        relevance: 1,
        reason:
          "generalist entry software-engineering level title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Entry Level Software Engineer",
        relevance: 1,
        reason:
          "generalist entry software-engineering title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Software Engineer, New Grad",
        relevance: 1,
        reason:
          "generalist new-grad software-engineering title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Software Engineering, New Grad",
        relevance: 1,
        reason:
          "generalist new-grad software engineering title; acceptable full-stack/product-engineering match when broad evidence exists",
      },
      {
        title: "Early Career Software Engineer",
        relevance: 1,
        reason:
          "generalist early-career software-engineering title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Graduate Software Engineer",
        relevance: 1,
        reason:
          "generalist graduate software-engineering title; acceptable full-stack/product-engineering match",
      },
      {
        title: "Frontend Engineer - New Grad",
        relevance: 0,
        reason:
          "frontend-only specialization; poor primary match for full-stack intent when full-stack or generalist SWE options exist",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 0,
        reason:
          "frontend-only specialization; poor primary match for full-stack intent when full-stack or generalist SWE options exist",
      },
      {
        title: "Frontend Engineer I",
        relevance: 0,
        reason:
          "frontend-only entry title; poor primary match for full-stack intent when full-stack or generalist SWE options exist",
      },
      {
        title: "Platform Engineer I",
        relevance: 0,
        reason:
          "platform/infrastructure title; poor primary match for entry full-stack intent",
      },
      {
        title: "Junior Backend Engineer",
        relevance: 0,
        reason:
          "backend-only specialization; poor primary match for full-stack intent when full-stack or generalist SWE options exist",
      },
      {
        title: "Backend Engineer I",
        relevance: 0,
        reason:
          "backend-only entry title; poor primary match for full-stack intent when full-stack or generalist SWE options exist",
      },
    ],
  },
  {
    queryId: "entry-level-frontend",
    labels: [
      {
        title: "Frontend Engineer - New Grad",
        relevance: 2,
        reason: "explicit new-grad frontend software-engineering title",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 2,
        reason: "explicit junior frontend software-engineering title",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 0,
        reason: "full-stack title does not satisfy frontend-only specialization intent",
      },
      {
        title: "Frontend Engineer I",
        relevance: 2,
        reason: "explicit frontend software-engineering entry title",
      },
    ],
  },
  {
    queryId: "fullstack",
    labels: [
      {
        title: "Fullstack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title variant",
      },
      {
        title: "Full Stack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 1,
        reason: "full-stack software-engineering title",
      },
      {
        title: "Full Stack Software Engineer",
        relevance: 2,
        reason: "explicit full-stack software-engineering title",
      },
      {
        title: "Full Stack Software Engineer, Early Career",
        relevance: 2,
        reason: "full-stack software-engineering title with early-career signal",
      },
      {
        title: "Full-Stack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title variant",
      },
      {
        title: "Backend Engineer",
        relevance: 0,
        reason: "backend-only title lacks full-stack specialization alignment",
      },
      {
        title: "Backend Engineer I",
        relevance: 0,
        reason: "backend-only entry title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer",
        relevance: 0,
        reason: "frontend-only title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer - New Grad",
        relevance: 0,
        reason: "frontend-only new-grad title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer I",
        relevance: 0,
        reason: "frontend-only entry title lacks full-stack specialization alignment",
      },
      {
        title: "Infrastructure Engineer",
        relevance: 0,
        reason: "infrastructure title lacks full-stack specialization alignment",
      },
      {
        title: "Junior Backend Engineer",
        relevance: 0,
        reason: "backend-only junior title lacks full-stack specialization alignment",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 0,
        reason: "frontend-only junior title lacks full-stack specialization alignment",
      },
      {
        title: "Platform Engineer",
        relevance: 0,
        reason: "platform title lacks full-stack specialization alignment",
      },
    ],
  },
  {
    queryId: "full-stack-engineer",
    labels: [
      {
        title: "Full Stack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title",
      },
      {
        title: "Full-Stack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title variant",
      },
      {
        title: "Fullstack Engineer",
        relevance: 2,
        reason: "exact full-stack software-engineering title variant",
      },
      {
        title: "Full Stack Engineer - New Grad",
        relevance: 1,
        reason: "full-stack software-engineering title",
      },
      {
        title: "Full Stack Software Engineer",
        relevance: 2,
        reason: "explicit full-stack software-engineering title",
      },
      {
        title: "Full Stack Software Engineer, Early Career",
        relevance: 2,
        reason: "full-stack software-engineering title with early-career signal",
      },
      {
        title: "Backend Engineer",
        relevance: 0,
        reason: "backend-only title lacks full-stack specialization alignment",
      },
      {
        title: "Backend Engineer I",
        relevance: 0,
        reason: "backend-only entry title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer",
        relevance: 0,
        reason: "frontend-only title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer - New Grad",
        relevance: 0,
        reason: "frontend-only new-grad title lacks full-stack specialization alignment",
      },
      {
        title: "Frontend Engineer I",
        relevance: 0,
        reason: "frontend-only entry title lacks full-stack specialization alignment",
      },
      {
        title: "Infrastructure Engineer",
        relevance: 0,
        reason: "infrastructure title lacks full-stack specialization alignment",
      },
      {
        title: "Junior Backend Engineer",
        relevance: 0,
        reason: "backend-only junior title lacks full-stack specialization alignment",
      },
      {
        title: "Junior Frontend Engineer",
        relevance: 0,
        reason: "frontend-only junior title lacks full-stack specialization alignment",
      },
      {
        title: "Platform Engineer",
        relevance: 0,
        reason: "platform title lacks full-stack specialization alignment",
      },
    ],
  },
  {
    queryId: "sales-engineer",
    labels: [
      {
        title: "Sales Engineer",
        relevance: 2,
        reason: "exact sales-engineering title; matches sales role-family intent",
      },
      {
        title: "Solutions Engineer",
        relevance: 1,
        reason: "adjacent sales-aligned solutions-engineering title",
      },
    ],
  },
  {
    queryId: "solutions-engineer",
    labels: [
      {
        title: "Solutions Engineer",
        relevance: 2,
        reason: "exact solutions-engineering title; matches sales role-family intent",
      },
      {
        title: "Sales Engineer",
        relevance: 1,
        reason: "adjacent sales-aligned sales-engineering title",
      },
    ],
  },
  {
    queryId: "engineering-manager",
    labels: [
      {
        title: "Engineering Manager",
        relevance: 2,
        reason: "exact engineering-management title; matches manager seniority intent",
      },
      {
        title: "Director of Engineering",
        relevance: 1,
        reason: "adjacent engineering-management title above manager level",
      },
    ],
  },
] as const;

const labelSetByQueryId = new Map(
  AUDIT_RELEVANCE_LABELS.map((labelSet) => [labelSet.queryId, labelSet]),
);

export function getRelevanceLabelSet(queryId: string): QueryRelevanceLabelSet | undefined {
  return labelSetByQueryId.get(queryId);
}

export function getRelevanceLabelMap(queryId: string): Map<string, JobRelevanceLabel> | undefined {
  const labelSet = getRelevanceLabelSet(queryId);
  if (!labelSet) {
    return undefined;
  }

  return new Map(
    labelSet.labels.map((label) => [normalizeAuditTitle(label.title), label]),
  );
}

export function countTotalExplicitJudgments(): number {
  return AUDIT_RELEVANCE_LABELS.reduce((sum, labelSet) => sum + labelSet.labels.length, 0);
}

export function isLabeledBenchmarkQueryId(queryId: string): queryId is LabeledBenchmarkQueryId {
  return (LABELED_BENCHMARK_QUERY_IDS as readonly string[]).includes(queryId);
}
