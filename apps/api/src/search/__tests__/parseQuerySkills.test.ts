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

  describe("C-family and symbolic skills", () => {
    it("parses C++ from normalized queries", () => {
      expect(parseSkills("backend engineer c++")).toEqual(["C++"]);
      expect(parseSkills("c++ backend engineer")).toEqual(["C++"]);
    });

    it("parses standalone C from normalized queries", () => {
      expect(parseSkills("backend engineer c")).toEqual(["C"]);
      expect(parseSkills("c backend engineer")).toEqual(["C"]);
    });

    it("parses both C and C++ from slash-separated query forms", () => {
      expect(parseSkills("backend engineer c/c++")).toEqual(["C", "C++"]);
      expect(parseSkills("backend engineer c++/c")).toEqual(["C", "C++"]);
      expect(parseSkills("c/c++ backend engineer")).toEqual(["C", "C++"]);
      expect(parseSkills("c++/c backend engineer")).toEqual(["C", "C++"]);
    });

    it("parses C# without collapsing to C", () => {
      expect(parseSkills("backend c# engineer")).toEqual(["C#"]);
    });

    it("parses existing symbolic aliases", () => {
      expect(parseSkills(".net backend engineer")).toEqual([".NET"]);
      expect(parseSkills("dotnet backend engineer")).toEqual([".NET"]);
      expect(parseSkills("node.js backend engineer")).toEqual(["Node.js"]);
      expect(parseSkills("nodejs backend engineer")).toEqual(["Node.js"]);
    });

    it("does not infer C from unrelated words containing the letter c", () => {
      expect(parseSkills("react cloud security candidate")).toEqual(["React"]);
      expect(parseSkills("backend engineer c++")).not.toContain("C");
      expect(parseSkills("backend c# engineer")).not.toContain("C");
    });

    it("preserves lowercase go and bare r guardrails", () => {
      expect(parseSkills("backend engineer go")).toEqual([]);
      expect(parseSkills("backend engineer r")).toEqual([]);
    });

    it("keeps Java and JavaScript distinct", () => {
      expect(parseSkills("backend java engineer")).toEqual(["Java"]);
      expect(parseSkills("backend javascript engineer")).toEqual(["JavaScript"]);
    });
  });
});
