import type { JobForScoring } from "../search.types.js";

export type QueryBreadthJobFixture = Partial<JobForScoring> &
  Pick<JobForScoring, "title">;

/**
 * Synthetic corpus for broad-vs-specialized query breadth guardrails.
 * Large enough to catch generic-SWE flooding without asserting universal real-data laws.
 */
export const QUERY_BREADTH_BENCHMARK_JOBS: QueryBreadthJobFixture[] = [
  // Generic entry SWE titles (no specialization evidence)
  {
    title: "Software Engineer Early Career",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Software Engineer, New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    skills: ["Python", "TypeScript"],
  },
  {
    title: "Software Engineering, New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    skills: ["Python", "Go"],
  },
  {
    title: "New Grad Software Engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Software Engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Software Engineering Intern",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Software Engineer I",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Graduate Software Engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "University Graduate Software Engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Early Career Software Engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
  },

  // Specialized entry SWE titles
  {
    title: "Backend Engineer I",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Frontend Engineer - New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Full Stack Software Engineer, Early Career",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Backend Developer",
    roleFamily: "software_engineering",
    seniority: "entry",
    description: "Build backend APIs and services.",
  },
  {
    title: "Platform Engineer I",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Backend Intern",
    roleFamily: "software_engineering",
    seniority: "entry",
    description: "Backend engineering internship building APIs.",
    skills: ["python", "postgresql"],
  },

  // Ambiguous titles requiring corroboration
  {
    title: "Engineer I",
    roleFamily: "software_engineering",
    seniority: "entry",
    description: "Software development role for early career engineers.",
  },
  {
    title: "Member of Technical Staff, New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    description: "Software engineering new graduate program.",
  },
  {
    title: "Technology Analyst, Campus",
    roleFamily: "software_engineering",
    seniority: "entry",
    description: "Campus software engineering analyst program.",
  },

  // Non-SWE / near-miss roles
  {
    title: "Customer Success Associate",
    roleFamily: "customer_success",
    seniority: "entry",
  },
  {
    title: "Mechanical Engineer",
    roleFamily: "hardware",
    seniority: "entry",
  },
  {
    title: "Mechanical Engineer I",
    roleFamily: "hardware",
    seniority: "entry",
  },
  {
    title: "Electrical Engineer I",
    roleFamily: "hardware",
    seniority: "entry",
  },
  {
    title: "Avionics Electrical Engineering Intern",
    roleFamily: "hardware",
    seniority: "entry",
  },
  {
    title: "Data Engineer I",
    roleFamily: "data",
    seniority: "entry",
  },
  {
    title: "Sales Engineer",
    roleFamily: "sales",
    seniority: "entry",
  },
  {
    title: "Customer Support Engineer",
    roleFamily: "customer_success",
    seniority: "entry",
  },

  // Wrong seniority
  {
    title: "Senior Backend Engineer",
    roleFamily: "software_engineering",
    seniority: "senior",
  },
  {
    title: "Software Engineer II",
    roleFamily: "software_engineering",
    seniority: "mid",
  },
  {
    title: "Staff Software Engineer",
    roleFamily: "software_engineering",
    seniority: "staff",
  },

  // Cross-specialization for ordering checks
  {
    title: "Frontend Engineer I",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
  {
    title: "Full Stack Engineer - New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
  },
];

export const QUERY_BREADTH_BENCHMARK_QUERIES = {
  broadEntrySwe: "entry level software engineer",
  entryBackend: "entry level backend",
  entryBackendEngineer: "entry level backend engineer",
  entryBackendSoftwareEngineer: "entry level backend software engineer",
  entryFrontend: "entry level frontend",
  entryFrontendEngineer: "entry level frontend engineer",
  entryFullstack: "entry level fullstack",
  entryFullStackEngineer: "entry level full stack engineer",
} as const;

/** Generic SWE titles that should not pass strict specialization queries. */
export const GENERIC_SWE_FLOOD_TITLES = [
  "Software Engineer Early Career",
  "New Grad Software Engineer",
  "Software Engineer, New Grad",
  "Software Engineering, New Grad",
  "Software Engineer",
  "Software Engineering Intern",
  "Software Engineer I",
  "Graduate Software Engineer",
] as const;

/** Generic new-grad SWE titles with broad skills that should not outrank specialized entry roles. */
export const GENERIC_NEW_GRAD_SWE_WITH_SKILLS: QueryBreadthJobFixture[] = [
  {
    title: "Software Engineer, New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    skills: ["Python", "TypeScript", "React"],
  },
  {
    title: "Software Engineering, New Grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    skills: ["Python", "Go"],
  },
];

/** Specialized SWE titles broad entry SWE should include. */
export const SPECIALIZED_SWE_INCLUDE_TITLES = [
  "Backend Engineer I",
  "Frontend Engineer - New Grad",
  "Full Stack Software Engineer, Early Career",
] as const;

/**
 * Jobs with weak normalized seniority but realistic entry/SWE signals.
 * Mirrors common corpus patterns that can invert broad vs specialized counts.
 */
export const WEAK_TAXONOMY_BENCHMARK_JOBS: QueryBreadthJobFixture[] = [
  {
    title: "Software Engineer",
    roleFamily: "software_engineering",
    seniority: null,
    description:
      "Build backend services, APIs, distributed systems, and server-side applications.",
  },
  {
    title: "Software Developer",
    roleFamily: "software_engineering",
    seniority: null,
    description:
      "Work on backend APIs, microservices, and cloud services for our platform.",
  },
  {
    title: "Platform Engineer",
    roleFamily: "software_engineering",
    seniority: null,
    description:
      "Build backend infrastructure, distributed systems, and platform services.",
  },
  {
    title: "Infrastructure Engineer",
    roleFamily: "software_engineering",
    seniority: null,
    description:
      "Design backend infrastructure, data storage, and server-side systems.",
  },
  {
    title: "Backend Engineer I",
    roleFamily: "software_engineering",
    seniority: null,
  },
  {
    title: "Junior Backend Engineer",
    roleFamily: "software_engineering",
    seniority: null,
  },
  {
    title: "Frontend Engineer I",
    roleFamily: "software_engineering",
    seniority: null,
    skills: ["React", "TypeScript"],
  },
  {
    title: "Full Stack Engineer - New Grad",
    roleFamily: "software_engineering",
    seniority: null,
  },
];

/** Generic SWE titles that should not pass strict backend queries via description-only evidence. */
export const DESCRIPTION_ONLY_BACKEND_FLOOD_TITLES = [
  "Software Engineer",
  "Software Developer",
  "Platform Engineer",
  "Infrastructure Engineer",
] as const;

export const FULL_BREADTH_BENCHMARK_JOBS: QueryBreadthJobFixture[] = [
  ...QUERY_BREADTH_BENCHMARK_JOBS,
  ...WEAK_TAXONOMY_BENCHMARK_JOBS,
];
