import { describe, expect, it } from "vitest";

import {
  classifySpecializationAlignment,
  hasBackendTitleEvidence,
  hasFrontendTitleEvidence,
  isSoftwareSpecializationIntent,
  missingSpecializationPenaltyLabel,
  specializationAlignmentSignalLabel,
  specializationConflictPenaltyLabel,
} from "../softwareSpecializationAlignment.js";
import { mockJob } from "./testHelpers.js";

describe("isSoftwareSpecializationIntent", () => {
  it("recognizes backend, frontend, and fullstack", () => {
    expect(isSoftwareSpecializationIntent("backend")).toBe(true);
    expect(isSoftwareSpecializationIntent("frontend")).toBe(true);
    expect(isSoftwareSpecializationIntent("fullstack")).toBe(true);
    expect(isSoftwareSpecializationIntent("data")).toBe(false);
    expect(isSoftwareSpecializationIntent(null)).toBe(false);
  });
});

describe("classifySpecializationAlignment", () => {
  it("classifies backend titles as explicit backend alignment", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({ title: "Backend Engineer I", skills: ["Python"] }),
        "standard",
      ).tier,
    ).toBe("explicit");
  });

  it("caps flight software intern without backend evidence on standard backend queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({
          title: "Flight Software Engineer Intern",
          description: "Build flight software systems and embedded avionics firmware.",
        }),
        "standard",
      ),
    ).toMatchObject({ tier: "missing_specialization" });
    expect(missingSpecializationPenaltyLabel("backend")).toBe(
      "missing backend specialization alignment",
    );
  });

  it("treats generic SWE with skill-only backend evidence as fallback on standard queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({
          title: "Flight Software Engineer Intern",
          description: "Build backend APIs and distributed systems for flight software.",
          skills: ["Python", "PostgreSQL"],
        }),
        "standard",
      ).tier,
    ).toBe("generic_swe");
  });

  it("conflicts on data science roles for frontend queries", () => {
    expect(
      classifySpecializationAlignment(
        "frontend",
        mockJob({ title: "Data Scientist, New Grad", roleFamily: "data" }),
        "standard",
      ),
    ).toMatchObject({
      tier: "conflict",
      conflictLabel: "data science",
    });
    expect(specializationConflictPenaltyLabel("data science")).toBe(
      "role specialization conflict: data science",
    );
  });

  it("conflicts on avionics electrical roles for backend queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({ title: "Avionics Electrical Engineering Intern" }),
        "standard",
      ).tier,
    ).toBe("conflict");
  });

  it("treats generic SWE as lower-confidence fallback on standard backend queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({ title: "Software Engineer Early Career", roleFamily: "software_engineering" }),
        "standard",
      ).tier,
    ).toBe("generic_swe");
  });

  it("treats description-only backend evidence on generic SWE as fallback on strict queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({
          title: "Software Engineer",
          roleFamily: "software_engineering",
          description: "Build backend services, APIs, and distributed systems.",
        }),
        "strict",
      ),
    ).toMatchObject({
      tier: "generic_swe",
      evidenceSources: [],
    });
  });

  it("keeps title-backed backend evidence explicit on strict queries", () => {
    expect(
      classifySpecializationAlignment(
        "backend",
        mockJob({ title: "Backend Engineer I", roleFamily: "software_engineering" }),
        "strict",
      ).tier,
    ).toBe("explicit");
  });

  it("treats full-stack titles as explicit for fullstack queries", () => {
    expect(
      classifySpecializationAlignment(
        "fullstack",
        mockJob({ title: "Full Stack Engineer" }),
        "strict",
      ).tier,
    ).toBe("explicit");
    expect(specializationAlignmentSignalLabel("fullstack")).toBe(
      "full-stack specialization alignment",
    );
  });

  it("treats frontend titles as adjacent for fullstack queries", () => {
    expect(
      classifySpecializationAlignment(
        "fullstack",
        mockJob({ title: "Frontend Engineer" }),
        "strict",
      ).tier,
    ).toBe("adjacent");
  });
});

describe("title evidence helpers", () => {
  it("detects backend and frontend title evidence", () => {
    expect(hasBackendTitleEvidence("Backend Engineer I")).toBe(true);
    expect(hasFrontendTitleEvidence("Junior Frontend Engineer")).toBe(true);
    expect(hasBackendTitleEvidence("Flight Software Engineer Intern")).toBe(false);
  });
});
