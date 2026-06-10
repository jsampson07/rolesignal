import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQuerySkills } from "../parseQuerySkills.js";

function parseSkills(query: string): string[] {
  return parseQuerySkills(buildQuerySearchText(query));
}

describe("parseQuerySkills", () => {
  it("returns an empty array for blank queries", () => {
    expect(parseSkills("")).toEqual([]);
    expect(parseSkills("   ")).toEqual([]);
  });

  it("extracts multiple skills from a compound query", () => {
    expect(parseSkills("backend python postgres")).toEqual(["PostgreSQL", "Python"]);
  });

  it("maps postgres alias to PostgreSQL", () => {
    expect(parseSkills("postgres backend engineer")).toEqual(["PostgreSQL"]);
  });

  it("does not treat role or seniority terms as skills", () => {
    expect(parseSkills("entry level software engineer")).toEqual([]);
    expect(parseSkills("senior software engineer")).toEqual([]);
    expect(parseSkills("engineering manager")).toEqual([]);
  });

  it("extracts skills alongside role terms without polluting canonical names", () => {
    expect(parseSkills("entry level python engineer")).toEqual(["Python"]);
    expect(parseSkills("senior react developer")).toEqual(["React"]);
  });

  it("uses the same canonical names as job skill extraction", () => {
    expect(parseSkills("typescript react node.js")).toEqual(["Node.js", "React", "TypeScript"]);
  });
});
