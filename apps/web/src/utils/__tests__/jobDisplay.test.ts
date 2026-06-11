import { describe, expect, it } from "vitest";

import { buildMatchSummary, buildPositiveSignalDisplayItems } from "../jobDisplay.js";

describe("buildPositiveSignalDisplayItems", () => {
  it("keeps overlap and requested-skill signals as separate display items", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, engineer",
        "mentions requested skill: C",
      ]),
    ).toEqual(["Matches on backend, engineer.", "Mentions requested skill: C."]);
  });

  it("displays C as its own requested-skill signal", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "software engineering role family",
        "query overlap: backend, engineer",
        "exact title match",
        "mentions requested skill: C",
      ]),
    ).toEqual([
      "Role family aligns with your search.",
      "Matches on backend, engineer.",
      "Strong title match for your query.",
      "Mentions requested skill: C.",
    ]);
  });

  it("removes C++ from the displayed overlap line when shown separately", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, engineer, c++",
        "mentions requested skill: C++",
      ]),
    ).toEqual(["Matches on backend, engineer.", "Mentions requested skill: C++."]);
  });

  it("removes postgres from the displayed overlap line for PostgreSQL skill matches", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, postgres",
        "mentions requested skill: PostgreSQL",
      ]),
    ).toEqual(["Matches on backend.", "Mentions requested skill: PostgreSQL."]);
  });

  it("removes python from the displayed overlap line for Python skill matches", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: python, software, engineer",
        "mentions requested skill: Python",
      ]),
    ).toEqual(["Matches on software, engineer.", "Mentions requested skill: Python."]);
  });

  it("removes multiple requested skills from overlap display", () => {
    expect(
      buildPositiveSignalDisplayItems([
        "query overlap: backend, python, postgres",
        "matches requested skills: PostgreSQL, Python",
      ]),
    ).toEqual([
      "Matches on backend.",
      "Matches requested skills: PostgreSQL, Python.",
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
    ).toEqual(["Matches on backend.", "Mentions requested skill: PostgreSQL."]);
  });

  it("does not add requested skills to overlap when no skill signal is present", () => {
    expect(
      buildPositiveSignalDisplayItems(["query overlap: backend, engineer, c++"]),
    ).toEqual(["Matches on backend, engineer, c++."]);
  });
});

describe("buildMatchSummary", () => {
  it("uses deduped overlap text in the summary when overlap remains", () => {
    expect(
      buildMatchSummary(
        ["query overlap: backend, postgres", "mentions requested skill: PostgreSQL"],
        [],
      ),
    ).toBe("Matches on backend.");
  });

  it("skips overlap summary when overlap tokens are fully represented as requested skills", () => {
    expect(
      buildMatchSummary(["query overlap: python", "mentions requested skill: Python"], []),
    ).toBe("Mentions requested skill: Python");
  });
});
