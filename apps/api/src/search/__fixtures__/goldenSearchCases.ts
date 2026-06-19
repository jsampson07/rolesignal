export type GoldenSearchJobFixture = {
  title: string;
  roleFamily: string | null;
  seniority: string | null;
  description?: string | null;
  location?: string | null;
  skills?: string[];
  experienceMinYears?: number | null;
  experienceMaxYears?: number | null;
  experienceRequirementText?: string | null;
  experienceConfidence?: string | null;
};

export type GoldenOrderPair = readonly [higherTitle: string, lowerTitle: string];

export type GoldenTitleExpectations = {
  anySignals?: readonly string[];
  allPenalties?: readonly string[];
};

export type GoldenSearchCase = {
  id: string;
  query: string;
  summary: string;
  jobs: readonly GoldenSearchJobFixture[];
  expectations: {
    mustInclude: readonly string[];
    mustExclude: readonly string[];
    orderBefore: readonly GoldenOrderPair[];
    topResult?: string;
    byTitle?: Readonly<Record<string, GoldenTitleExpectations>>;
  };
};

/** Description crafted to trigger token overlap without title alignment. */
export const GOLDEN_NEAR_MISS_DESCRIPTION =
  "Work with customers on technology solutions, support collaboration across teams, and help drive product adoption with software tools.";

export const GOLDEN_SEARCH_CASES: readonly GoldenSearchCase[] = [
  {
    id: "entry-level-software-engineer",
    query: "entry level software engineer",
    summary:
      "Entry SWE intent should surface explicit and inferred entry titles while filtering senior, staff, management, sales, and generic mid SWE roles.",
    jobs: [
      {
        title: "Entry Level Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "University Graduate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
      {
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      },
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Software Engineer IC-02",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Customer Success Associate",
        roleFamily: "product",
        seniority: "entry",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Customer Support Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Solutions Engineer",
        roleFamily: "sales",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Staff Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
      {
        title: "Mechanical Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
    ],
    expectations: {
      mustInclude: [
        "Entry Level Software Engineer",
        "New Grad Software Engineer",
        "Software Engineer I",
        "University Graduate Software Engineer",
        "Backend Engineer I",
      ],
      mustExclude: [
        "Senior Software Engineer",
        "Staff Engineer",
        "Staff Software Engineer",
        "Engineering Manager",
        "Sales Engineer",
        "Solutions Engineer",
        "Software Engineer IC-02",
        "Customer Success Associate",
        "Customer Support Engineer",
        "Mechanical Engineer",
      ],
      orderBefore: [
        ["Entry Level Software Engineer", "New Grad Software Engineer"],
        ["New Grad Software Engineer", "Backend Engineer I"],
        ["Backend Engineer I", "Software Engineer I"],
        ["Entry Level Software Engineer", "Senior Software Engineer"],
      ],
      topResult: "Entry Level Software Engineer",
      byTitle: {
        "Entry Level Software Engineer": {
          anySignals: ["explicit entry title: entry level", "entry-level seniority"],
        },
        "New Grad Software Engineer": {
          anySignals: ["explicit entry title: new grad", "entry-level seniority"],
        },
        "Senior Software Engineer": {
          allPenalties: ["senior seniority"],
        },
        "Sales Engineer": {
          allPenalties: ["sales role family"],
        },
        "Customer Success Associate": {
          allPenalties: ["role family conflict: customer success"],
        },
        "Customer Support Engineer": {
          allPenalties: ["role family conflict: support engineering"],
        },
        "Mechanical Engineer": {
          allPenalties: ["role family conflict: non-software engineering discipline"],
        },
      },
    },
  },
  {
    id: "software-engineer",
    query: "software engineer",
    summary:
      "Generic SWE intent should include software engineering titles at any seniority while excluding non-SWE engineer and customer-facing near-miss roles.",
    jobs: [
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Staff Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Mechanical Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Electrical Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Customer Support Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Customer Success Associate",
        roleFamily: "product",
        seniority: "entry",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Solutions Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      },
    ],
    expectations: {
      mustInclude: [
        "Software Engineer",
        "Senior Software Engineer",
        "Staff Software Engineer",
      ],
      mustExclude: [
        "Mechanical Engineer",
        "Electrical Engineer",
        "Customer Support Engineer",
        "Customer Success Associate",
        "Sales Engineer",
        "Solutions Engineer",
        "Engineering Manager",
      ],
      orderBefore: [
        ["Software Engineer", "Senior Software Engineer"],
        ["Software Engineer", "Staff Software Engineer"],
        ["Software Engineer", "Backend Engineer I"],
        ["Senior Software Engineer", "Backend Engineer I"],
      ],
      topResult: "Software Engineer",
      byTitle: {
        "Software Engineer": {
          anySignals: ["title contains software engineer"],
        },
        "Mechanical Engineer": {
          allPenalties: ["role family conflict: non-software engineering discipline"],
        },
        "Customer Support Engineer": {
          allPenalties: ["role family conflict: support engineering"],
        },
        "Sales Engineer": {
          allPenalties: ["sales role family"],
        },
      },
    },
  },
  {
    id: "new-grad-software-engineer",
    query: "new grad software engineer",
    summary:
      "New-grad SWE intent should prefer explicit new-grad titles over inferred entry titles and exclude senior-plus roles.",
    jobs: [
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Early Career Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
      {
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      },
      {
        title: "Software Engineer IC-02",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: [
        "New Grad Software Engineer",
        "Early Career Software Engineer",
        "Backend Engineer I",
        "Software Engineer I",
      ],
      mustExclude: [
        "Senior Software Engineer",
        "Staff Engineer",
        "Director of Engineering",
        "Software Engineer IC-02",
      ],
      orderBefore: [
        ["New Grad Software Engineer", "Backend Engineer I"],
        ["New Grad Software Engineer", "Software Engineer I"],
        ["Early Career Software Engineer", "Backend Engineer I"],
      ],
      byTitle: {
        "New Grad Software Engineer": {
          anySignals: ["explicit entry title: new grad"],
        },
        "Senior Software Engineer": {
          allPenalties: ["senior seniority"],
        },
        "Staff Engineer": {
          allPenalties: ["staff seniority"],
        },
      },
    },
  },
  {
    id: "backend-engineer",
    query: "backend engineer",
    summary:
      "Backend SWE intent should rank backend-aligned titles highest and exclude unrelated sales, data, and management roles.",
    jobs: [
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Senior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Data Analyst",
        roleFamily: "data",
        seniority: "mid",
      },
      {
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      },
      {
        title: "Customer Support Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Mechanical Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
    ],
    expectations: {
      mustInclude: [
        "Backend Engineer I",
        "Senior Backend Engineer",
      ],
      mustExclude: [
        "Sales Engineer",
        "Data Analyst",
        "Engineering Manager",
        "Customer Support Engineer",
        "Mechanical Engineer",
        "Software Engineer",
      ],
      orderBefore: [
        ["Backend Engineer I", "Senior Software Engineer"],
        ["Senior Backend Engineer", "Senior Software Engineer"],
      ],
      topResult: "Backend Engineer I",
      byTitle: {
        "Backend Engineer I": {
          anySignals: ["software engineering role family"],
        },
        "Sales Engineer": {
          allPenalties: ["sales role family"],
        },
        "Engineering Manager": {
          allPenalties: ["engineering management role family"],
        },
      },
    },
  },
  {
    id: "senior-software-engineer",
    query: "senior software engineer",
    summary:
      "Senior IC SWE intent should rank the exact senior match first and penalize entry-aligned titles even when descriptions mention senior engineers.",
    jobs: [
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
        description:
          "Lead complex initiatives across the core product surface and mentor other engineers.",
      },
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        description:
          "Join the platform team as a new graduate. You will ship features with mentorship from senior engineers.",
      },
      {
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Customer Support Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Mechanical Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: GOLDEN_NEAR_MISS_DESCRIPTION,
      },
      {
        title: "Staff Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
      },
    ],
    expectations: {
      mustInclude: ["Senior Software Engineer"],
      mustExclude: [
        "New Grad Software Engineer",
        "Software Engineer I",
        "Sales Engineer",
        "Customer Support Engineer",
        "Mechanical Engineer",
      ],
      orderBefore: [
        ["Senior Software Engineer", "New Grad Software Engineer"],
        ["Senior Software Engineer", "Software Engineer I"],
        ["Senior Software Engineer", "Staff Engineer"],
      ],
      topResult: "Senior Software Engineer",
      byTitle: {
        "Senior Software Engineer": {
          anySignals: ["senior seniority matches query"],
        },
        "New Grad Software Engineer": {
          allPenalties: ["entry-level seniority mismatches senior query"],
        },
        "Software Engineer I": {
          allPenalties: ["inferred entry title: software engineer i mismatches senior query"],
        },
      },
    },
  },
  {
    id: "sales-engineer",
    query: "sales engineer",
    summary:
      "Sales intent should rank sales-aligned roles first and exclude generic software engineering matches driven by engineer token overlap.",
    jobs: [
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Solutions Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
    ],
    expectations: {
      mustInclude: ["Sales Engineer", "Solutions Engineer"],
      mustExclude: ["Software Engineer", "Senior Software Engineer"],
      orderBefore: [
        ["Sales Engineer", "Software Engineer"],
        ["Sales Engineer", "Senior Software Engineer"],
        ["Solutions Engineer", "Software Engineer"],
      ],
      topResult: "Sales Engineer",
      byTitle: {
        "Sales Engineer": {
          anySignals: ["sales role family"],
        },
        "Software Engineer": {
          allPenalties: ["software engineering role family mismatches sales query"],
        },
      },
    },
  },
  {
    id: "director",
    query: "director",
    summary:
      "Director management intent should surface director roles and avoid boosting IC titles from description-only director mentions.",
    jobs: [
      {
        title: "Director of Engineering",
        roleFamily: "engineering_management",
        seniority: "director",
      },
      {
        title: "Engineering Manager",
        roleFamily: "engineering_management",
        seniority: "manager",
      },
      {
        title: "Staff Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        description:
          "Set technical direction for analytics infrastructure and partner with directors on roadmap planning.",
      },
      {
        title: "Software Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: ["Director of Engineering"],
      mustExclude: ["Staff Engineer", "Software Engineer I", "Full Stack Engineer"],
      orderBefore: [
        ["Director of Engineering", "Engineering Manager"],
        ["Director of Engineering", "Staff Engineer"],
        ["Director of Engineering", "Software Engineer I"],
      ],
      topResult: "Director of Engineering",
      byTitle: {
        "Director of Engineering": {
          anySignals: ["director seniority matches query", "title overlap: director"],
        },
      },
    },
  },
  {
    id: "entry-level-associate-with-experience-requirement",
    query: "entry level software engineer",
    summary:
      "Associate titles with stated years-of-experience requirements should rank below explicit entry titles but remain visible when otherwise relevant.",
    jobs: [
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Associate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        experienceMinYears: 3,
        experienceMaxYears: null,
        experienceRequirementText: "3+ years of professional software engineering experience required",
        experienceConfidence: "high",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
    ],
    expectations: {
      mustInclude: ["New Grad Software Engineer", "Associate Software Engineer"],
      mustExclude: ["Senior Software Engineer"],
      orderBefore: [["New Grad Software Engineer", "Associate Software Engineer"]],
      byTitle: {
        "Associate Software Engineer": {
          allPenalties: [
            "experience requirement is a possible stretch for entry-level intent",
          ],
        },
      },
    },
  },
  {
    id: "new-grad-associate-with-heavy-experience-requirement",
    query: "new grad software engineer",
    summary:
      "New-grad intent should heavily penalize or exclude associate titles that clearly require multi-year experience.",
    jobs: [
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Associate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        experienceMinYears: 5,
        experienceMaxYears: null,
        experienceRequirementText: "5+ years of software engineering experience required",
        experienceConfidence: "high",
      },
    ],
    expectations: {
      mustInclude: ["New Grad Software Engineer"],
      mustExclude: ["Associate Software Engineer"],
      orderBefore: [["New Grad Software Engineer", "Associate Software Engineer"]],
      byTitle: {
        "Associate Software Engineer": {
          allPenalties: ["experience requirement mismatches new-grad intent"],
        },
      },
    },
  },
  {
    id: "entry-level-associate-with-unknown-experience",
    query: "entry level software engineer",
    summary:
      "Missing experience metadata should remain neutral and not exclude otherwise entry-aligned associate titles.",
    jobs: [
      {
        title: "Associate Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
    ],
    expectations: {
      mustInclude: ["Associate Software Engineer", "New Grad Software Engineer"],
      mustExclude: ["Senior Software Engineer"],
      orderBefore: [["New Grad Software Engineer", "Associate Software Engineer"]],
    },
  },
  {
    id: "senior-query-ignores-experience-penalties",
    query: "senior software engineer",
    summary:
      "Senior IC queries should not penalize high experience requirements on otherwise matching senior roles.",
    jobs: [
      {
        title: "Senior Software Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
        experienceMinYears: 5,
        experienceMaxYears: null,
        experienceRequirementText: "5+ years of software engineering experience required",
        experienceConfidence: "high",
      },
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
    ],
    expectations: {
      mustInclude: ["Senior Software Engineer"],
      mustExclude: ["New Grad Software Engineer"],
      orderBefore: [["Senior Software Engineer", "New Grad Software Engineer"]],
      topResult: "Senior Software Engineer",
      byTitle: {
        "Senior Software Engineer": {
          anySignals: ["senior seniority matches query"],
        },
        "New Grad Software Engineer": {
          allPenalties: ["entry-level seniority mismatches senior query"],
        },
      },
    },
  },
  {
    id: "entry-level-backend",
    query: "entry level backend",
    summary:
      "Entry-level backend intent should prefer backend-aligned roles and cap generic SWE without backend evidence.",
    jobs: [
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Build APIs, backend services, and distributed systems.",
        skills: ["Python", "PostgreSQL"],
      },
      {
        title: "Junior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Develop server-side services and backend APIs.",
        skills: ["Java", "MySQL"],
      },
      {
        title: "Software Engineer Early Career",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Early career software engineering across the product stack.",
      },
      {
        title: "Avionics Electrical Engineering Intern",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Electrical engineering internship supporting avionics systems.",
      },
      {
        title: "Flight Software Engineer Intern",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Build flight software systems and embedded avionics firmware.",
      },
      {
        title: "Data Scientist, New Grad",
        roleFamily: "data",
        seniority: "entry",
        description: "New grad data science role building ML models.",
      },
      {
        title: "Frontend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Build React UI and client-side web applications.",
        skills: ["React", "TypeScript"],
      },
    ],
    expectations: {
      mustInclude: ["Backend Engineer I", "Junior Backend Engineer"],
      mustExclude: [
        "Software Engineer Early Career",
        "Avionics Electrical Engineering Intern",
        "Flight Software Engineer Intern",
        "Data Scientist, New Grad",
        "Frontend Engineer I",
      ],
      orderBefore: [["Backend Engineer I", "Frontend Engineer I"]],
      topResult: "Junior Backend Engineer",
      byTitle: {
        "Backend Engineer I": {
          anySignals: ["backend specialization alignment"],
        },
        "Software Engineer Early Career": {
          allPenalties: [
            "generic software engineering fallback below backend specialization threshold",
          ],
        },
        "Avionics Electrical Engineering Intern": {
          allPenalties: ["role specialization conflict: non-software engineering discipline"],
        },
        "Flight Software Engineer Intern": {
          allPenalties: ["missing backend specialization alignment"],
        },
        "Data Scientist, New Grad": {
          allPenalties: ["role specialization conflict: data science"],
        },
      },
    },
  },
  {
    id: "entry-level-backend-engineer",
    query: "entry level backend engineer",
    summary:
      "Entry-level backend engineer should prefer backend-aligned roles and exclude generic SWE without backend evidence.",
    jobs: [
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Junior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Software Engineer Early Career",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Flight Software Engineer Intern",
        roleFamily: "software_engineering",
        seniority: "entry",
        description: "Build flight software systems and embedded avionics firmware.",
      },
      {
        title: "Frontend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["React", "TypeScript"],
      },
    ],
    expectations: {
      mustInclude: ["Backend Engineer I", "Junior Backend Engineer"],
      mustExclude: [
        "Software Engineer Early Career",
        "Flight Software Engineer Intern",
        "Frontend Engineer I",
      ],
      orderBefore: [["Junior Backend Engineer", "Backend Engineer I"]],
    },
  },
  {
    id: "entry-level-frontend",
    query: "entry level frontend",
    summary:
      "Entry-level frontend intent should prefer frontend roles and cap generic SWE without frontend evidence.",
    jobs: [
      {
        title: "Frontend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["React", "TypeScript"],
      },
      {
        title: "Junior Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["JavaScript", "CSS"],
      },
      {
        title: "Data Scientist, New Grad",
        roleFamily: "data",
        seniority: "entry",
        description: "New grad data science role building ML models.",
      },
      {
        title: "Software Engineer Early Career",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "PostgreSQL"],
      },
    ],
    expectations: {
      mustInclude: ["Frontend Engineer I", "Junior Frontend Engineer"],
      mustExclude: [
        "Software Engineer Early Career",
        "Data Scientist, New Grad",
        "Backend Engineer I",
      ],
      orderBefore: [["Junior Frontend Engineer", "Frontend Engineer I"]],
      topResult: "Junior Frontend Engineer",
      byTitle: {
        "Software Engineer Early Career": {
          allPenalties: [
            "generic software engineering fallback below frontend specialization threshold",
          ],
        },
        "Data Scientist, New Grad": {
          allPenalties: ["role specialization conflict: data science"],
        },
        "Frontend Engineer I": {
          anySignals: ["frontend specialization alignment"],
        },
      },
    },
  },
  {
    id: "entry-level-frontend-engineer",
    query: "entry level frontend engineer",
    summary:
      "Entry-level frontend engineer should behave similarly to entry level frontend.",
    jobs: [
      {
        title: "Frontend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Junior Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Data Scientist, New Grad",
        roleFamily: "data",
        seniority: "entry",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
    ],
    expectations: {
      mustInclude: ["Frontend Engineer I", "Junior Frontend Engineer"],
      mustExclude: ["Data Scientist, New Grad", "Backend Engineer I"],
      orderBefore: [["Junior Frontend Engineer", "Frontend Engineer I"]],
    },
  },
  {
    id: "frontend-engineer",
    query: "frontend engineer",
    summary:
      "Frontend engineer intent should rank explicit frontend roles above full-stack and generic SWE roles.",
    jobs: [
      {
        title: "Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Senior Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "senior",
      },
      {
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: [
        "Frontend Engineer",
        "Senior Frontend Engineer",
        "Full Stack Engineer",
      ],
      mustExclude: [],
      orderBefore: [
        ["Frontend Engineer", "Full Stack Engineer"],
        ["Frontend Engineer", "Software Engineer"],
        ["Senior Frontend Engineer", "Full Stack Engineer"],
        ["Full Stack Engineer", "Software Engineer"],
      ],
      topResult: "Frontend Engineer",
      byTitle: {
        "Frontend Engineer": {
          anySignals: ["frontend specialization alignment"],
        },
      },
    },
  },
  {
    id: "fullstack",
    query: "fullstack",
    summary:
      "Bare fullstack intent should prefer full-stack roles over frontend-only or backend-only matches.",
    jobs: [
      {
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: ["Full Stack Engineer", "Full Stack Software Engineer"],
      mustExclude: [],
      orderBefore: [
        ["Full Stack Engineer", "Frontend Engineer"],
        ["Full Stack Engineer", "Backend Engineer I"],
        ["Full Stack Software Engineer", "Software Engineer"],
      ],
      topResult: "Full Stack Engineer",
    },
  },
  {
    id: "full-stack-engineer",
    query: "full stack engineer",
    summary:
      "Full stack engineer intent should strongly prefer full-stack titles with frontend/backend as adjacent matches.",
    jobs: [
      {
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: ["Full Stack Engineer", "Full Stack Software Engineer", "Frontend Engineer", "Backend Engineer"],
      mustExclude: [],
      orderBefore: [
        ["Full Stack Engineer", "Frontend Engineer"],
        ["Full Stack Engineer", "Backend Engineer"],
        ["Full Stack Engineer", "Software Engineer"],
        ["Full Stack Software Engineer", "Software Engineer"],
      ],
      topResult: "Full Stack Engineer",
      byTitle: {
        "Full Stack Engineer": {
          anySignals: ["full-stack specialization alignment"],
        },
      },
    },
  },
  {
    id: "entry-level-fullstack",
    query: "entry level fullstack",
    summary:
      "Entry-level full-stack intent should prefer explicit full-stack entry titles and generalist SWE with broad evidence over single-sided backend/frontend roles.",
    jobs: [
      {
        title: "Full Stack Software Engineer, Early Career",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Full Stack Engineer - New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Software Engineer, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "React", "TypeScript"],
      },
      {
        title: "Frontend Engineer - New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Junior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
      {
        title: "Platform Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
    ],
    expectations: {
      mustInclude: [
        "Full Stack Software Engineer, Early Career",
        "Full Stack Engineer - New Grad",
        "Software Engineer, New Grad",
      ],
      mustExclude: ["Platform Engineer I"],
      orderBefore: [
        ["Full Stack Engineer - New Grad", "Frontend Engineer - New Grad"],
        ["Software Engineer, New Grad", "Junior Backend Engineer"],
        ["Full Stack Software Engineer, Early Career", "Junior Backend Engineer"],
      ],
      byTitle: {
        "Software Engineer, New Grad": {
          anySignals: ["generalist full-stack specialization alignment"],
        },
        "Frontend Engineer - New Grad": {
          allPenalties: ["single-sided specialization below full-stack intent"],
        },
      },
    },
  },
  {
    id: "data-scientist-new-grad",
    query: "data scientist new grad",
    summary:
      "Data-scientist new-grad intent should prefer data roles and cap generic new-grad SWE leakage.",
    jobs: [
      {
        title: "Data Scientist, New Grad",
        roleFamily: "data",
        seniority: "entry",
      },
      {
        title: "Data Engineer, New Grad",
        roleFamily: "data",
        seniority: "entry",
      },
      {
        title: "Software Engineer, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "TypeScript"],
      },
      {
        title: "New Grad Software Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "Java"],
      },
      {
        title: "Software Engineering, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
      },
    ],
    expectations: {
      mustInclude: ["Data Scientist, New Grad", "Data Engineer, New Grad"],
      mustExclude: [
        "Software Engineer, New Grad",
        "New Grad Software Engineer",
        "Software Engineering, New Grad",
      ],
      orderBefore: [
        ["Data Scientist, New Grad", "Software Engineer, New Grad"],
        ["Data Engineer, New Grad", "Software Engineer, New Grad"],
      ],
      topResult: "Data Scientist, New Grad",
      byTitle: {
        "Software Engineer, New Grad": {
          allPenalties: ["role family does not match data query intent"],
        },
      },
    },
  },
  {
    id: "entry-level-backend-new-grad-flood",
    query: "entry level backend",
    summary:
      "Entry-level backend should rank explicit backend titles above generic new-grad SWE with broad skills.",
    jobs: [
      {
        title: "Junior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Java", "MySQL"],
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "PostgreSQL"],
      },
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
    ],
    expectations: {
      mustInclude: ["Junior Backend Engineer", "Backend Engineer I"],
      mustExclude: ["Software Engineer, New Grad", "Software Engineering, New Grad"],
      orderBefore: [
        ["Junior Backend Engineer", "Software Engineer, New Grad"],
        ["Backend Engineer I", "Software Engineer, New Grad"],
      ],
      topResult: "Junior Backend Engineer",
      byTitle: {
        "Software Engineer, New Grad": {
          allPenalties: [
            "generic software engineering fallback below backend specialization threshold",
          ],
        },
      },
    },
  },
  {
    id: "entry-level-backend-engineer-new-grad-flood",
    query: "entry level backend engineer",
    summary:
      "Entry-level backend engineer should rank explicit backend titles above generic new-grad SWE with broad skills.",
    jobs: [
      {
        title: "Junior Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Java", "MySQL"],
      },
      {
        title: "Backend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "PostgreSQL"],
      },
      {
        title: "Software Engineer, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["Python", "TypeScript", "React"],
      },
    ],
    expectations: {
      mustInclude: ["Junior Backend Engineer", "Backend Engineer I"],
      mustExclude: ["Software Engineer, New Grad"],
      orderBefore: [
        ["Junior Backend Engineer", "Software Engineer, New Grad"],
        ["Backend Engineer I", "Software Engineer, New Grad"],
      ],
    },
  },
  {
    id: "entry-level-frontend-new-grad-flood",
    query: "entry level frontend",
    summary:
      "Entry-level frontend should rank explicit frontend titles above generic new-grad SWE with broad skills.",
    jobs: [
      {
        title: "Frontend Engineer I",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["React", "TypeScript"],
      },
      {
        title: "Junior Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["JavaScript", "CSS"],
      },
      {
        title: "Software Engineer, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["React", "TypeScript", "Python"],
      },
      {
        title: "Software Engineering, New Grad",
        roleFamily: "software_engineering",
        seniority: "entry",
        skills: ["React", "Vue"],
      },
    ],
    expectations: {
      mustInclude: ["Frontend Engineer I", "Junior Frontend Engineer"],
      mustExclude: ["Software Engineer, New Grad", "Software Engineering, New Grad"],
      orderBefore: [
        ["Junior Frontend Engineer", "Software Engineer, New Grad"],
        ["Frontend Engineer I", "Software Engineer, New Grad"],
      ],
      topResult: "Junior Frontend Engineer",
      byTitle: {
        "Software Engineer, New Grad": {
          allPenalties: [
            "generic software engineering fallback below frontend specialization threshold",
          ],
        },
      },
    },
  },
  {
    id: "fullstack-variant-consistency",
    query: "fullstack",
    summary:
      "Bare fullstack should behave like full stack engineer: prefer full-stack roles and exclude unrelated low-score matches.",
    jobs: [
      {
        title: "Full Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Fullstack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Full-Stack Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "AI Developer",
        roleFamily: "software_engineering",
        seniority: "mid",
        description: "Fullstack development across frontend and backend systems.",
      },
      {
        title: "Account Executive, Commercial Hunter",
        roleFamily: null,
        seniority: null,
      },
    ],
    expectations: {
      mustInclude: ["Full Stack Engineer", "Fullstack Engineer", "Full-Stack Engineer"],
      mustExclude: ["Software Engineer", "AI Developer", "Account Executive, Commercial Hunter"],
      orderBefore: [
        ["Full Stack Engineer", "Software Engineer"],
        ["Fullstack Engineer", "AI Developer"],
      ],
      byTitle: {
        "Full Stack Engineer": {
          anySignals: ["full-stack specialization alignment"],
        },
        "Software Engineer": {
          allPenalties: [
            "generic software engineering fallback below full-stack specialization threshold",
          ],
        },
      },
    },
  },
  {
    id: "fullstack-software-engineer",
    query: "fullstack software engineer",
    summary:
      "Compact full-stack SWE intent should rank explicit full-stack titles above generic SWE with generalist evidence.",
    jobs: [
      {
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Staff Fullstack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        skills: ["Python", "React", "TypeScript"],
      },
      {
        title: "Software Engineer, Full-Stack (Remote)",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["Python", "React", "TypeScript"],
        description: "Build product features end-to-end across web applications.",
      },
      {
        title: "Backend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: [
        "Full Stack Software Engineer",
        "Staff Fullstack Software Engineer",
        "Software Engineer, Full-Stack (Remote)",
      ],
      mustExclude: [],
      orderBefore: [
        ["Full Stack Software Engineer", "Software Engineer"],
        ["Staff Fullstack Software Engineer", "Software Engineer"],
        ["Software Engineer, Full-Stack (Remote)", "Software Engineer"],
        ["Full Stack Software Engineer", "Backend Engineer"],
      ],
      topResult: "Full Stack Software Engineer",
      byTitle: {
        "Full Stack Software Engineer": {
          anySignals: ["full-stack specialization alignment"],
        },
        "Staff Fullstack Software Engineer": {
          anySignals: ["full-stack specialization alignment"],
        },
        "Software Engineer": {
          anySignals: ["generalist full-stack specialization alignment"],
        },
      },
    },
  },
  {
    id: "full-stack-software-engineer-spaced",
    query: "full stack software engineer",
    summary:
      "Spaced full-stack SWE intent should align with compact fullstack software engineer ordering.",
    jobs: [
      {
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Staff Fullstack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        skills: ["Python", "React"],
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["Python", "React", "TypeScript"],
        description: "Ship features across the stack for web applications.",
      },
    ],
    expectations: {
      mustInclude: ["Full Stack Software Engineer", "Staff Fullstack Software Engineer"],
      mustExclude: [],
      orderBefore: [
        ["Full Stack Software Engineer", "Software Engineer"],
        ["Staff Fullstack Software Engineer", "Software Engineer"],
      ],
      topResult: "Full Stack Software Engineer",
    },
  },
  {
    id: "frontend-software-engineer",
    query: "frontend software engineer",
    summary:
      "Frontend SWE intent should rank explicit frontend titles above DevOps/flight-software roles with weak skill evidence.",
    jobs: [
      {
        title: "Frontend Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Frontend Engineer, Payments & Risk",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["React", "TypeScript"],
      },
      {
        title: "DevOps Engineer – Flight Software",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["AWS", "CI/CD", "Docker", "GitLab", "Linux", "Python", "Terraform"],
        description: "Build flight software systems and embedded avionics firmware.",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["Python", "PostgreSQL"],
      },
    ],
    expectations: {
      mustInclude: ["Frontend Software Engineer", "Frontend Engineer, Payments & Risk"],
      mustExclude: ["Software Engineer"],
      orderBefore: [
        ["Frontend Software Engineer", "DevOps Engineer – Flight Software"],
        ["Frontend Engineer, Payments & Risk", "DevOps Engineer – Flight Software"],
        ["Frontend Software Engineer", "Frontend Engineer, Payments & Risk"],
      ],
      topResult: "Frontend Software Engineer",
      byTitle: {
        "Frontend Engineer, Payments & Risk": {
          anySignals: ["frontend specialization alignment"],
        },
        "DevOps Engineer – Flight Software": {
          allPenalties: ["missing frontend specialization alignment"],
        },
      },
    },
  },
  {
    id: "backend-software-engineer",
    query: "backend software engineer",
    summary:
      "Backend SWE intent should keep explicit backend titles above generic SWE without backend evidence.",
    jobs: [
      {
        title: "Backend Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer - Backend",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["React", "TypeScript"],
      },
      {
        title: "Frontend Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: ["Backend Software Engineer", "Software Engineer - Backend"],
      mustExclude: ["Software Engineer", "Frontend Engineer"],
      orderBefore: [
        ["Backend Software Engineer", "Software Engineer - Backend"],
        ["Backend Software Engineer", "Software Engineer"],
        ["Software Engineer - Backend", "Software Engineer"],
      ],
      topResult: "Backend Software Engineer",
    },
  },
  {
    id: "software-engineer-broad",
    query: "software engineer",
    summary:
      "Broad software engineer intent should still rank generic SWE titles highly without over-demoting them.",
    jobs: [
      {
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Backend Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Frontend Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      },
      {
        title: "Sales Engineer",
        roleFamily: "sales",
        seniority: "mid",
      },
    ],
    expectations: {
      mustInclude: ["Software Engineer", "Backend Software Engineer", "Frontend Software Engineer"],
      mustExclude: ["Sales Engineer"],
      orderBefore: [["Software Engineer", "Sales Engineer"]],
      topResult: "Software Engineer",
      byTitle: {
        "Software Engineer": {
          anySignals: ["exact title match"],
        },
      },
    },
  },
];
