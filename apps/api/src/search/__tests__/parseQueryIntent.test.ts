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
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
    });
  });

  it('detects senior software engineering intent for "senior software engineer"', () => {
    expect(intentFor("senior software engineer")).toEqual({
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      explicitlyWantsSeniorPlus: true,
      explicitlyWantsSales: false,
      wantsSeniorIc: true,
      wantsManagement: false,
      isBroadCategoryQuery: false,
    });
  });

  it('detects sales intent and suppresses software engineering intent for "sales engineer"', () => {
    expect(intentFor("sales engineer")).toEqual({
      wantsSoftwareEngineering: false,
      wantsEntryLevel: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: true,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
    });
  });

  it('detects software engineering intent without seniority for "software engineer"', () => {
    expect(intentFor("software engineer")).toEqual({
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: false,
    });
  });

  it('classifies "engineering" as a broad category query without entry-level intent', () => {
    expect(intentFor("engineering")).toEqual({
      wantsSoftwareEngineering: true,
      wantsEntryLevel: false,
      explicitlyWantsSeniorPlus: false,
      explicitlyWantsSales: false,
      wantsSeniorIc: false,
      wantsManagement: false,
      isBroadCategoryQuery: true,
    });
  });

  it('classifies single-word category queries like "backend" and "data" as broad', () => {
    expect(intentFor("backend").isBroadCategoryQuery).toBe(true);
    expect(intentFor("data").isBroadCategoryQuery).toBe(true);
    expect(intentFor("backend").wantsEntryLevel).toBe(false);
    expect(intentFor("data").wantsEntryLevel).toBe(false);
  });
});
