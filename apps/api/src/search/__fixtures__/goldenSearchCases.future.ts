import type { GoldenSearchCase } from "./goldenSearchCases.js";

export type FutureGoldenSearchCase = GoldenSearchCase & {
  blockedBy: "experience-awareness";
  note: string;
};

// Promoted to GOLDEN_SEARCH_CASES in feat/entry-level-ranking-confidence.
export const FUTURE_GOLDEN_SEARCH_CASES: readonly FutureGoldenSearchCase[] = [
  {
    id: "entry-level-associate-with-experience-requirement",
    query: "entry level software engineer",
    blockedBy: "experience-awareness",
    note:
      "Associate titles with stated years-of-experience requirements should rank below explicit entry titles but remain visible when otherwise relevant.",
    summary:
      "Associate Software Engineer with 3+ years should become lower confidence for entry-level searches.",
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
        description: "3+ years of professional software engineering experience required.",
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
      orderBefore: [
        ["New Grad Software Engineer", "Associate Software Engineer"],
      ],
      byTitle: {
        "Associate Software Engineer": {
          allPenalties: ["experience requirement mismatches entry-level intent"],
        },
      },
    },
  },
  {
    id: "new-grad-associate-with-heavy-experience-requirement",
    query: "new grad software engineer",
    blockedBy: "experience-awareness",
    note:
      "New-grad intent should heavily penalize or exclude associate titles that clearly require multi-year experience.",
    summary:
      "Associate Software Engineer with 5+ years should be heavily penalized or excluded for new-grad searches.",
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
        description: "5+ years of software engineering experience required.",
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
    blockedBy: "experience-awareness",
    note:
      "Missing experience metadata should remain neutral and not exclude otherwise entry-aligned associate titles.",
    summary:
      "Unknown experience should stay neutral rather than excluding otherwise relevant entry-like roles.",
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
      orderBefore: [
        ["New Grad Software Engineer", "Associate Software Engineer"],
      ],
    },
  },
];
