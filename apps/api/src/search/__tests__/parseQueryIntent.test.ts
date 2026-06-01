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
    });
  });
});
