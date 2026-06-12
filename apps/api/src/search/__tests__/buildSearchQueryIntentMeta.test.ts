import { describe, expect, it } from "vitest";

import { buildSearchQueryIntentMeta } from "../buildSearchQueryIntentMeta.js";
import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";

function intentMetaFor(query: string) {
  return buildSearchQueryIntentMeta(parseQueryIntent(buildQuerySearchText(query)));
}

describe("buildSearchQueryIntentMeta", () => {
  it("maps compound software engineering intent with entry-level seniority", () => {
    expect(intentMetaFor("entry level software engineer")).toEqual({
      roleFamily: { value: "software_engineering", label: "Software engineering" },
      specialization: null,
      seniority: [{ value: "entry", label: "Entry-level" }],
      requestedSkills: [],
      titlePhrase: "software engineer",
      hasTitleSpecialization: false,
    });
  });

  it("uses the New grad label override for explicit new-grad queries", () => {
    expect(intentMetaFor("new grad software engineer")).toEqual({
      roleFamily: { value: "software_engineering", label: "Software engineering" },
      specialization: null,
      seniority: [{ value: "new_grad", label: "New grad" }],
      requestedSkills: [],
      titlePhrase: "software engineer",
      hasTitleSpecialization: false,
    });
  });

  it("maps specialization and symbolic requested skills", () => {
    expect(intentMetaFor("backend engineer c++")).toEqual({
      roleFamily: { value: "software_engineering", label: "Software engineering" },
      specialization: { value: "backend", label: "Backend" },
      seniority: [],
      requestedSkills: [{ value: "C++", label: "C++" }],
      titlePhrase: "backend engineer",
      hasTitleSpecialization: false,
    });
  });

  it("maps broad-category queries with skills and specialization", () => {
    expect(intentMetaFor("backend postgres")).toEqual({
      roleFamily: { value: "software_engineering", label: "Software engineering" },
      specialization: { value: "backend", label: "Backend" },
      seniority: [],
      requestedSkills: [{ value: "PostgreSQL", label: "PostgreSQL" }],
      titlePhrase: null,
      hasTitleSpecialization: false,
    });
  });

  it("dedupes data role family and data specialization", () => {
    const meta = intentMetaFor("data engineer");

    expect(meta).toEqual({
      roleFamily: { value: "data", label: "Data" },
      specialization: null,
      seniority: [],
      requestedSkills: [],
      titlePhrase: "data engineer",
      hasTitleSpecialization: false,
    });
  });

  it("maps sales intent without software engineering chips", () => {
    expect(intentMetaFor("sales engineer")).toEqual({
      roleFamily: { value: "sales", label: "Sales" },
      specialization: null,
      seniority: [],
      requestedSkills: [],
      titlePhrase: "sales engineer",
      hasTitleSpecialization: false,
    });
  });

  it("omits metadata for skill-only sparse queries", () => {
    expect(intentMetaFor("python")).toBeUndefined();
    expect(intentMetaFor("postgres")).toBeUndefined();
    expect(intentMetaFor("c++")).toBeUndefined();
  });

  it("dedupes duplicate seniority targets", () => {
    const intent = parseQueryIntent(buildQuerySearchText("entry level software engineer"));
    const meta = buildSearchQueryIntentMeta({
      ...intent,
      explicitSeniorityTargets: ["entry", "entry"],
    });

    expect(meta?.seniority).toEqual([{ value: "entry", label: "Entry-level" }]);
  });

  it("returns undefined for low-signal nonsense queries", () => {
    expect(intentMetaFor("quantum physicist")).toBeUndefined();
  });
});
