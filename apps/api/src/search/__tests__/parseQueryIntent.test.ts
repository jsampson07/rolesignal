import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../scoreJob.js";

function intentFor(query: string) {
  return parseQueryIntent(buildQuerySearchText(query));
}

describe("parseQueryIntent", () => {
  it('detects entry-level software engineering intent for "entry level software engineer"', () => {
    expect(intentFor("entry level software engineer")).toEqual({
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
    });
  });

  it('detects the same entry-level software engineering intent for "software engineer entry level"', () => {
    expect(intentFor("software engineer entry level")).toEqual(
      intentFor("entry level software engineer"),
    );
  });

  it('detects senior software engineering intent for "senior software engineer"', () => {
    expect(intentFor("senior software engineer")).toEqual({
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
    });
  });

  it('detects sales intent and suppresses software engineering intent for "sales engineer"', () => {
    expect(intentFor("sales engineer")).toEqual({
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
    });
  });

  it('detects software engineering intent without seniority for "software engineer"', () => {
    expect(intentFor("software engineer")).toEqual({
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
    });
  });

  it('classifies "engineering" as a broad category query without entry-level intent', () => {
    expect(intentFor("engineering")).toEqual({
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
    expect(intentFor("director")).toEqual({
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
    });
  });

  it('detects explicit new-grad intent for "new grad software engineer"', () => {
    expect(intentFor("new grad software engineer")).toMatchObject({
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
    expect(intentFor("entry level")).toEqual({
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
    });
  });
});
