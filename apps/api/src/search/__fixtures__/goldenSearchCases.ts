export type GoldenSearchJobFixture = {
  title: string;
  roleFamily: string | null;
  seniority: string | null;
  description?: string | null;
  location?: string | null;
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
        "Engineering Manager",
        "Sales Engineer",
        "Software Engineer IC-02",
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
    ],
    expectations: {
      mustInclude: [
        "Backend Engineer I",
        "Senior Backend Engineer",
        "Software Engineer",
      ],
      mustExclude: ["Sales Engineer", "Data Analyst", "Engineering Manager"],
      orderBefore: [
        ["Backend Engineer I", "Software Engineer"],
        ["Backend Engineer I", "Senior Software Engineer"],
        ["Senior Backend Engineer", "Software Engineer"],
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
    ],
    expectations: {
      mustInclude: ["Senior Software Engineer"],
      mustExclude: [
        "New Grad Software Engineer",
        "Software Engineer I",
        "Sales Engineer",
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
];
