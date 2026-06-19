import { describe, expect, it } from "vitest";

import { buildMatchSummary, buildPositiveSignalDisplayItems } from "../jobDisplay.js";

describe("buildPositiveSignalDisplayItems", () => {
  it("keeps overlap and requested-skill signals as separate display items", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, engineer",
        "mentions requested skill: C",
      ]),
    ).toEqual(["Mentions requested skill: C.", "Matches on backend, engineer."]);
  });

  it("suppresses redundant signals when exact title match is present", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "software engineering role family",
        "query overlap: backend, engineer",
        "exact title match",
        "mentions requested skill: C",
      ]),
    ).toEqual(["Mentions requested skill: C."]);
  });

  it("removes C++ from the displayed overlap line when shown separately", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, engineer, c++",
        "mentions requested skill: C++",
      ]),
    ).toEqual(["Mentions requested skill: C++.", "Matches on backend, engineer."]);
  });

  it("removes postgres from the displayed overlap line for PostgreSQL skill matches", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, postgres",
        "mentions requested skill: PostgreSQL",
      ]),
    ).toEqual(["Mentions requested skill: PostgreSQL.", "Matches on backend."]);
  });

  it("removes python from the displayed overlap line for Python skill matches", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: python, software, engineer",
        "mentions requested skill: Python",
      ]),
    ).toEqual(["Mentions requested skill: Python.", "Matches on software, engineer."]);
  });

  it("removes multiple requested skills from overlap display", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, python, postgres",
        "matches requested skills: PostgreSQL, Python",
      ]),
    ).toEqual([
      "Matches requested skills: PostgreSQL, Python.",
      "Matches on backend.",
    ]);
  });

  it("does not render an empty overlap item when all overlap tokens are requested skills", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: python",
        "mentions requested skill: Python",
      ]),
    ).toEqual(["Mentions requested skill: Python."]);
  });

  it("leaves non-skill overlap tokens unchanged", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, platform, engineer",
      ]),
    ).toEqual(["Matches on backend, platform, engineer."]);
  });

  it("dedupes title overlap display the same way as query overlap", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "title overlap: backend, postgres",
        "mentions requested skill: PostgreSQL",
      ]),
    ).toEqual(["Mentions requested skill: PostgreSQL.", "Matches on backend."]);
  });

  it("does not add requested skills to overlap when no skill signal is present", () => {
    expect(
      buildPositiveSignalDisplayItems(["query overlap: backend, engineer, c++"]),
    ).toEqual(["Matches on backend, engineer, c++."]);
  });

  it("hides internal token coverage and category overlap signals", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "title overlap: engineer",
        "title indicates engineering role",
        "software engineering role family",
        "ordered title token coverage (100%)",
        "category overlap: software",
      ]),
    ).toEqual([
      "Matches on engineer.",
      "Title indicates an engineering role.",
      "Software engineering role family.",
    ]);
  });

  it("dedupes duplicate role-family humanized text", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "software engineering role family",
        "backend engineer role family alignment",
        "query overlap: backend",
      ]),
    ).toEqual(["Matches on backend.", "Software engineering role family."]);
  });

  it("keeps seniority and experience evidence for entry-level matches", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "software engineering role family",
        "entry-level seniority",
        "explicit entry title: new grad",
        "title contains software engineer",
        "query overlap: entry, software, engineer",
        "experience requirement aligns with entry-level intent",
      ]),
    ).toEqual([
      "Listed experience aligns with your entry-level search.",
      "Matches on entry, software, engineer.",
      "Software engineering role family.",
      "Title includes software engineer.",
    ]);
  });
});

describe("buildMatchSummary", () => {
  it("uses full-title summary for exact full title matches", () => {
    expect(
      buildMatchSummary(
        ["software engineering role family", "query overlap: backend, engineer, security", "exact full title match"],
        [],
      ),
    ).toBe("Strong full-title match for your query.");
  });

  it("uses title-specific summary for exact title matches", () => {
    expect(
      buildMatchSummary(
        ["software engineering role family", "query overlap: backend, engineer", "exact title match"],
        [],
      ),
    ).toBe("Strong title match for your query.");
  });

  it("uses specialization-aware summary for exact base role phrase without specialization", () => {
    expect(
      buildMatchSummary(
        [
          "software engineering role family",
          "query overlap: software, engineer",
          "exact base role phrase match without query specialization",
        ],
        [],
      ),
    ).toBe(
      "Matches the software engineer role, but not the specialization in your query.",
    );
  });

  it("uses close-title summary for near-exact title prefix matches", () => {
    expect(
      buildMatchSummary(
        ["title overlap: director", "director seniority matches query", "near-exact title prefix match"],
        [],
      ),
    ).toBe("Close title match for your query.");
  });

  it("uses entry-level title-evidence summary when present", () => {
    expect(
      buildMatchSummary(
        [
          "software engineering role family",
          "entry-level seniority",
          "explicit entry title: new grad",
          "query overlap: entry, software, engineer",
        ],
        [],
      ),
    ).toBe("Entry-level role with matching title signals.");
  });

  it("uses cautious summary for broad category-style matches", () => {
    expect(
      buildMatchSummary(
        [
          "title overlap: engineer",
          "title indicates engineering role",
          "software engineering role family",
          "ordered title token coverage (100%)",
        ],
        [],
      ),
    ).toBe("Possible match on a broad search — review details.");
  });

  it("uses deduped overlap text in the summary when overlap remains", () => {
    expect(
      buildMatchSummary(
        ["query overlap: backend, postgres", "mentions requested skill: PostgreSQL"],
        [],
      ),
    ).toBe("Matches on backend.");
  });

  it("uses requested-skill summary when overlap tokens are fully represented as requested skills", () => {
    expect(
      buildMatchSummary(["query overlap: python", "mentions requested skill: Python"], []),
    ).toBe("Mentions requested skill: Python.");
  });

  it("appends caveats consistently", () => {
    expect(
      buildMatchSummary(["exact title match"], ["senior seniority"]),
    ).toBe("Strong title match for your query, with some caveats.");
  });
});
