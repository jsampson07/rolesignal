import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import { filterRelevantResults } from "../relevance.js";
import {
  classifySpecializationAlignment,
  hasFullstackTitleEvidence,
  skillContainsTerm,
} from "../softwareSpecializationAlignment.js";
import { findRanked, mockJob, rankJobsDetailed } from "./testHelpers.js";

function relevantTitles(query: string, jobs: ReturnType<typeof mockJob>[]): string[] {
  return filterRelevantResults(rankJobsDetailed(query, jobs)).map((result) => result.job.title);
}

describe("search specialization title calibration", () => {
  it("parses compact specialized software engineer compound phrases", () => {
    const fullstack = parseQueryIntent(buildQuerySearchText("fullstack software engineer"));
    expect(fullstack.titlePhraseQuery).toBe("fullstack software engineer");
    expect(fullstack.fullTitleQuery).toBe("fullstack software engineer");
    expect(fullstack.primaryRolePhrase).toBe("fullstack software engineer");

    const frontend = parseQueryIntent(buildQuerySearchText("frontend software engineer"));
    expect(frontend.titlePhraseQuery).toBe("frontend software engineer");

    const backend = parseQueryIntent(buildQuerySearchText("backend software engineer"));
    expect(backend.titlePhraseQuery).toBe("backend software engineer");
  });

  it("keeps compact and spaced full-stack software engineer top results consistent", () => {
    const jobs = [
      mockJob({
        title: "Full Stack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
      }),
      mockJob({
        title: "Staff Fullstack Software Engineer",
        roleFamily: "software_engineering",
        seniority: "staff",
        skills: ["Python", "React"],
      }),
      mockJob({
        title: "Software Engineer",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["Python", "React", "TypeScript"],
        description: "Ship features across the stack for web applications.",
      }),
    ];

    const compactTop = relevantTitles("fullstack software engineer", jobs).slice(0, 2);
    const spacedTop = relevantTitles("full stack software engineer", jobs).slice(0, 2);

    expect(compactTop).toEqual(spacedTop);
    expect(compactTop[0]).toBe("Full Stack Software Engineer");
    expect(compactTop).not.toContain("Software Engineer");
  });

  it("does not treat Linux as frontend skill evidence via ux substring", () => {
    expect(skillContainsTerm("linux", "ux")).toBe(false);
    expect(skillContainsTerm("linux", "ui")).toBe(false);
    expect(skillContainsTerm("react", "act")).toBe(false);
    expect(skillContainsTerm("typescript", "script")).toBe(false);
    expect(skillContainsTerm("ui design", "ui")).toBe(true);
    expect(skillContainsTerm("ux research", "ux")).toBe(true);

    expect(
      classifySpecializationAlignment(
        "frontend",
        mockJob({
          title: "DevOps Engineer – Flight Software",
          roleFamily: "software_engineering",
          skills: ["AWS", "CI/CD", "Docker", "GitLab", "Linux", "Python", "Terraform"],
          description: "Build flight software systems and embedded avionics firmware.",
        }),
        "strict",
      ).tier,
    ).not.toBe("explicit");
  });

  it("detects compact fullstack software engineer titles", () => {
    expect(hasFullstackTitleEvidence("Staff Fullstack Software Engineer")).toBe(true);
    expect(hasFullstackTitleEvidence("Software Engineer, Full-Stack (Remote)")).toBe(true);
  });

  it("ranks frontend engineer titles above devops flight software for frontend software engineer", () => {
    const jobs = [
      mockJob({
        title: "Frontend Engineer, Payments & Risk",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["React", "TypeScript"],
      }),
      mockJob({
        title: "DevOps Engineer – Flight Software",
        roleFamily: "software_engineering",
        seniority: "mid",
        skills: ["AWS", "CI/CD", "Docker", "GitLab", "Linux", "Python", "Terraform"],
        description: "Build flight software systems and embedded avionics firmware.",
      }),
    ];

    const ranked = rankJobsDetailed("frontend software engineer", jobs);
    const frontend = findRanked(ranked, "Frontend Engineer, Payments & Risk");
    const devops = findRanked(ranked, "DevOps Engineer – Flight Software");

    expect(frontend).toBeDefined();
    expect(devops).toBeDefined();
    expect(frontend!.score).toBeGreaterThan(devops!.score);
  });
});
