import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";

function intentFor(query: string) {
  return parseQueryIntent(buildQuerySearchText(query));
}

describe("parseQueryIntent", () => {
  it('detects entry-level software engineering intent for "entry level software engineer"', () => {
    expect(intentFor("entry level software engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
      wantsEntryLevel: true,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: false,
      explicitSeniorityTargets: ["entry"],
      requestedSkills: [],
      requiresStrictSoftwareEngineeringAlignment: true,
    });
  });

  it('detects the same entry-level software engineering intent for "software engineer entry level"', () => {
    const reordered = intentFor("software engineer entry level");
    const canonical = intentFor("entry level software engineer");

    expect(reordered).toMatchObject({
      wantsBroadEngineering: canonical.wantsBroadEngineering,
      wantsExplicitSoftwareEngineerTitle: canonical.wantsExplicitSoftwareEngineerTitle,
      wantsSoftwareEngineering: canonical.wantsSoftwareEngineering,
      wantsEntryLevel: canonical.wantsEntryLevel,
      wantsExplicitNewGrad: canonical.wantsExplicitNewGrad,
      explicitlyWantsSeniorPlus: canonical.explicitlyWantsSeniorPlus,
      explicitlyWantsSales: canonical.explicitlyWantsSales,
      wantsSeniorIc: canonical.wantsSeniorIc,
      wantsManagement: canonical.wantsManagement,
      isBroadCategoryQuery: canonical.isBroadCategoryQuery,
      isTitleOrSeniorityOnlyQuery: canonical.isTitleOrSeniorityOnlyQuery,
      explicitSeniorityTargets: canonical.explicitSeniorityTargets,
      requestedSkills: canonical.requestedSkills,
      queryShape: canonical.queryShape,
      roleFamilyIntent: canonical.roleFamilyIntent,
      disallowedSenioritySignals: canonical.disallowedSenioritySignals,
    });
    expect(reordered.titlePhraseQuery).toBe("entry level software engineer");
  });

  it('detects senior software engineering intent for "senior software engineer"', () => {
    expect(intentFor("senior software engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: true,
      explicitlyWantsSales: false,
      wantsSeniorIc: true,
      wantsManagement: false,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: false,
      explicitSeniorityTargets: ["senior"],
      requestedSkills: [],
    });
  });

  it('detects sales intent and suppresses software engineering intent for "sales engineer"', () => {
    expect(intentFor("sales engineer")).toMatchObject({
      wantsBroadEngineering: false,
      wantsExplicitSoftwareEngineerTitle: false,
      wantsSoftwareEngineering: false,
      wantsEntryLevel: false,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: true,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: false,
      explicitSeniorityTargets: [],
      requestedSkills: [],
    });
  });

  it('detects software engineering intent without seniority for "software engineer"', () => {
    expect(intentFor("software engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: false,
      explicitSeniorityTargets: [],
      requestedSkills: [],
    });
  });

  it('classifies "engineering" as a broad category query without entry-level intent', () => {
    expect(intentFor("engineering")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: false,
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: true,
      isTitleOrSeniorityOnlyQuery: false,
      explicitSeniorityTargets: [],
      requestedSkills: [],
    });
  });

  it('classifies single-word category queries like "backend" and "data" as broad', () => {
    expect(intentFor("backend").isBroadCategoryQuery).toBe(true);
    expect(intentFor("data").isBroadCategoryQuery).toBe(true);
    expect(intentFor("backend").wantsEntryLevel).toBe(false);
    expect(intentFor("data").wantsEntryLevel).toBe(false);
    expect(intentFor("backend").isTitleOrSeniorityOnlyQuery).toBe(false);
    expect(intentFor("data").isTitleOrSeniorityOnlyQuery).toBe(false);
  });

  it('classifies "director" as a title/seniority-only management query', () => {
    expect(intentFor("director")).toMatchObject({
      wantsBroadEngineering: false,
      wantsExplicitSoftwareEngineerTitle: false,
      wantsSoftwareEngineering: false,
      wantsEntryLevel: false,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: true,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: true,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: true,
      explicitSeniorityTargets: ["director"],
      requestedSkills: [],
    });
  });

  it('detects explicit new-grad intent for "new grad software engineer"', () => {
    expect(intentFor("new grad software engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
      wantsEntryLevel: true,
      wantsExplicitNewGrad: true,
    });
  });

  it('does not treat broader entry-level queries as explicit new-grad intent', () => {
    expect(intentFor("entry level software engineer").wantsExplicitNewGrad).toBe(false);
    expect(intentFor("junior backend engineer").wantsExplicitNewGrad).toBe(false);
  });

  it('classifies "entry level" as a title/seniority-only entry query', () => {
    expect(intentFor("entry level")).toMatchObject({
      wantsBroadEngineering: false,
      wantsExplicitSoftwareEngineerTitle: false,
      wantsSoftwareEngineering: false,
      wantsEntryLevel: true,
      wantsExplicitNewGrad: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
      isTitleOrSeniorityOnlyQuery: true,
      explicitSeniorityTargets: ["entry"],
      requestedSkills: [],
    });
  });

  it("includes parsed query skills on intent", () => {
    expect(intentFor("backend python postgres").requestedSkills).toEqual([
      "PostgreSQL",
      "Python",
    ]);
  });

  it('detects broad engineering without explicit software-engineer title intent for "backend engineer"', () => {
    expect(intentFor("backend engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: false,
      wantsSoftwareEngineering: true,
    });
  });

  it('detects explicit software-engineer title intent for "backend software engineer"', () => {
    expect(intentFor("backend software engineer")).toMatchObject({
      wantsBroadEngineering: true,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
    });
  });

  it('detects explicit software-engineer title intent for standalone "swe"', () => {
    expect(intentFor("swe")).toMatchObject({
      wantsBroadEngineering: false,
      wantsExplicitSoftwareEngineerTitle: true,
      wantsSoftwareEngineering: true,
      requiresStrictSoftwareEngineeringAlignment: true,
    });
  });

  it("requires strict SWE alignment for compound software-specialized queries", () => {
    expect(intentFor("software engineer").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("backend engineer").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("entry level software engineer").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("new grad software engineer").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("frontend engineer").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
  });

  it("requires specialization alignment for backend, frontend, and fullstack queries", () => {
    expect(intentFor("backend").requiresSpecializationAlignment).toBe(true);
    expect(intentFor("backend").specializationAlignmentStrictness).toBe("relaxed");
    expect(intentFor("entry level backend").requiresSpecializationAlignment).toBe(true);
    expect(intentFor("entry level backend").specializationAlignmentStrictness).toBe("strict");
    expect(intentFor("entry level backend").requiresStrictSoftwareEngineeringAlignment).toBe(true);
    expect(intentFor("backend engineer").specializationAlignmentStrictness).toBe("strict");
    expect(intentFor("entry level frontend").requiresSpecializationAlignment).toBe(true);
    expect(intentFor("entry level frontend").specializationAlignmentStrictness).toBe("strict");
    expect(intentFor("entry level frontend").isTitleOrSeniorityOnlyQuery).toBe(false);
    expect(intentFor("fullstack").requiresSpecializationAlignment).toBe(true);
    expect(intentFor("full stack engineer").specializationAlignmentStrictness).toBe("strict");
  });

  it("treats fullstack variants as compound specialization queries", () => {
    for (const query of ["fullstack", "full-stack", "full stack"]) {
      const intent = intentFor(query);
      expect(intent.queryShape, query).toBe("compound");
      expect(intent.specializationIntent, query).toBe("fullstack");
      expect(intent.isBroadCategoryQuery, query).toBe(false);
      expect(intent.requiresStrictSoftwareEngineeringAlignment, query).toBe(true);
      expect(intent.specializationAlignmentStrictness, query).not.toBe("relaxed");
    }
  });

  it("does not require strict SWE alignment for broad category queries", () => {
    expect(intentFor("engineering").requiresStrictSoftwareEngineeringAlignment).toBe(false);
    expect(intentFor("backend").requiresStrictSoftwareEngineeringAlignment).toBe(false);
    expect(intentFor("frontend").requiresStrictSoftwareEngineeringAlignment).toBe(false);
    expect(intentFor("entry level").requiresStrictSoftwareEngineeringAlignment).toBe(false);
    expect(intentFor("sales engineer").requiresStrictSoftwareEngineeringAlignment).toBe(false);
  });

  it("requires strict SWE alignment for entry-level software specialization queries", () => {
    expect(intentFor("entry level backend").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("entry level frontend").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
    expect(intentFor("entry level fullstack").requiresStrictSoftwareEngineeringAlignment).toBe(
      true,
    );
  });

  it("uses compact specialized software engineer phrases for title closeness", () => {
    expect(intentFor("fullstack software engineer").titlePhraseQuery).toBe(
      "fullstack software engineer",
    );
    expect(intentFor("frontend software engineer").titlePhraseQuery).toBe(
      "frontend software engineer",
    );
    expect(intentFor("backend software engineer").titlePhraseQuery).toBe(
      "backend software engineer",
    );
  });
});
