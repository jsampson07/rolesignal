import { describe, expect, it } from "vitest";

import {
  extractJobSkills,
  stripSkillTokensFromNormalizedQuery,
} from "../extract-job-skills.js";
import { buildQuerySearchText } from "../../search/normalize.js";

describe("extractJobSkills", () => {
  it("returns an empty array when title and description are blank", () => {
    expect(extractJobSkills({ title: "  ", description: null })).toEqual([]);
  });

  it("normalizes React aliases to React", () => {
    expect(
      extractJobSkills({
        title: "Frontend Engineer",
        description: "Experience with React.js and ReactJS required.",
      }),
    ).toEqual(["React"]);
  });

  it("normalizes Node.js aliases", () => {
    expect(
      extractJobSkills({
        title: "Backend Engineer",
        description: "Build services with NodeJS and Node.js.",
      }),
    ).toEqual(["Node.js"]);
  });

  it("extracts multiple skills from a realistic posting", () => {
    const skills = extractJobSkills({
      title: "Full Stack Engineer",
      description:
        "You will work with TypeScript, React, PostgreSQL, and AWS. Familiarity with Docker and Kubernetes is a plus.",
    });

    expect(skills).toEqual(
      expect.arrayContaining(["AWS", "Docker", "Kubernetes", "PostgreSQL", "React", "TypeScript"]),
    );
    expect(skills).toHaveLength(6);
  });

  it("strips HTML before matching", () => {
    expect(
      extractJobSkills({
        title: "Software Engineer",
        description: "<p>Strong <strong>TypeScript</strong> and <em>Python</em> skills.</p>",
      }),
    ).toEqual(["Python", "TypeScript"]);
  });

  it("does not match generic lowercase go as Go", () => {
    expect(
      extractJobSkills({
        title: "Product Manager",
        description: "You will go to market quickly and help teams go faster.",
      }),
    ).toEqual([]);
  });

  it("matches Go when capitalized and Golang alias", () => {
    expect(
      extractJobSkills({
        title: "Systems Engineer",
        description: "Experience with Go and Python required.",
      }),
    ).toEqual(["Go", "Python"]);

    expect(
      extractJobSkills({
        title: "Backend Engineer",
        description: "We use Golang for core services.",
      }),
    ).toEqual(["Go"]);
  });

  it("does not match bare R without strong context", () => {
    expect(
      extractJobSkills({
        title: "Analyst",
        description: "Review metrics and prepare reports for leadership.",
      }),
    ).not.toContain("R");
  });

  it("matches R only with strong contextual phrases", () => {
    expect(
      extractJobSkills({
        title: "Data Scientist",
        description: "Proficiency in Python, R, and SQL required.",
      }),
    ).toEqual(expect.arrayContaining(["Python", "R", "SQL"]));

    expect(
      extractJobSkills({
        title: "Data Scientist",
        description: "Experience with R programming and RStudio preferred.",
      }),
    ).toEqual(expect.arrayContaining(["R"]));
  });

  it("does not match bare C in ordinary text", () => {
    expect(
      extractJobSkills({
        title: "Coordinator",
        description: "Grades A, B, C are used for performance reviews.",
      }),
    ).not.toContain("C");
  });

  it("detects C++ and C# explicitly", () => {
    expect(
      extractJobSkills({
        title: "Systems Engineer",
        description: "Strong C++ and C# experience required.",
      }),
    ).toEqual(["C#", "C++"]);
  });

  it("detects standalone C in safe technical contexts", () => {
    expect(
      extractJobSkills({
        title: "Embedded Engineer",
        description: "Experience with C required.",
      }),
    ).toEqual(["C"]);

    expect(
      extractJobSkills({
        title: "Embedded Engineer",
        description: "Programming in C, C++, and Python.",
      }),
    ).toEqual(["C", "C++", "Python"]);
  });

  it("detects both C and C++ from slash-separated forms", () => {
    expect(
      extractJobSkills({
        title: "Systems Engineer",
        description: "C/C++ development experience required.",
      }),
    ).toEqual(["C", "C++"]);

    expect(
      extractJobSkills({
        title: "Systems Engineer",
        description: "C++/C development experience required.",
      }),
    ).toEqual(["C", "C++"]);
  });

  it("detects lowercase c++ and c/c++ in job text", () => {
    expect(
      extractJobSkills({
        title: "Backend Engineer",
        description: "Must know c++ and c#.",
      }),
    ).toEqual(["C#", "C++"]);

    expect(
      extractJobSkills({
        title: "Embedded Engineer",
        description: "Experience with c/c++ in embedded systems.",
      }),
    ).toEqual(["C", "C++"]);
  });

  it("does not infer C from unrelated words containing the letter c", () => {
    expect(
      extractJobSkills({
        title: "Frontend Engineer",
        description: "React, cloud, and security experience required.",
      }),
    ).toEqual(["React"]);

    expect(
      extractJobSkills({
        title: "Recruiter",
        description: "Find the best candidate for the role.",
      }),
    ).not.toContain("C");
  });

  it("detects Java and JavaScript independently", () => {
    expect(
      extractJobSkills({
        title: "Backend Engineer",
        description: "Build Java services on the JVM.",
      }),
    ).toEqual(["Java"]);

    expect(
      extractJobSkills({
        title: "Frontend Engineer",
        description: "Write JavaScript for customer-facing features.",
      }),
    ).toEqual(["JavaScript"]);

    expect(
      extractJobSkills({
        title: "Full Stack Engineer",
        description: "Experience with JavaScript and Java required.",
      }),
    ).toEqual(["Java", "JavaScript"]);
  });

  it("does not treat JavaScript mentions as Java", () => {
    expect(
      extractJobSkills({
        title: "Frontend Engineer",
        description: "Deep JavaScript expertise required.",
      }),
    ).toEqual(["JavaScript"]);
    expect(
      extractJobSkills({
        title: "Frontend Engineer",
        description: "Deep JavaScript expertise required.",
      }),
    ).not.toContain("Java");
  });

  it("extracts skills from title when description is null", () => {
    expect(
      extractJobSkills({
        title: "Senior React Engineer",
        description: null,
      }),
    ).toEqual(["React"]);
  });

  it("deduplicates and returns a stable sorted list", () => {
    expect(
      extractJobSkills({
        title: "Platform Engineer",
        description: "Python, python, and PYTHON across the stack.",
      }),
    ).toEqual(["Python"]);
  });
});

describe("stripSkillTokensFromNormalizedQuery", () => {
  it("strips parsed skill tokens without mangling unrelated words", () => {
    const normalizedQuery = buildQuerySearchText(
      "backend engineer c++ react cloud security candidate",
    );

    expect(
      stripSkillTokensFromNormalizedQuery(normalizedQuery, ["C++"]),
    ).toBe("backend engineer react cloud security candidate");
  });

  it("strips C using boundary-aware patterns instead of every c substring", () => {
    const normalizedQuery = buildQuerySearchText(
      "backend engineer c react cloud security candidate",
    );

    expect(stripSkillTokensFromNormalizedQuery(normalizedQuery, ["C"])).toBe(
      "backend engineer react cloud security candidate",
    );
  });

  it("strips longer C-family skills before bare C", () => {
    const normalizedQuery = buildQuerySearchText("backend engineer c++/c");

    expect(
      stripSkillTokensFromNormalizedQuery(normalizedQuery, ["C", "C++"]),
    ).toBe("backend engineer");
  });
});
