import { describe, expect, it } from "vitest";

import { buildQuerySearchText } from "../normalize.js";
import { parseQueryIntent } from "../parseQueryIntent.js";
import type {
  QueryIntentV2,
  QueryShape,
  RoleFamilyIntent,
  SeniorityTarget,
  SpecializationIntent,
} from "../search.types.js";

type IntentFixtureExpectation = {
  queryWithoutSkills: string;
  queryShape: QueryShape;
  primaryRolePhrase: string | null;
  titlePhraseQuery: string;
  fullTitleQuery: string;
  hasTitleSpecialization: boolean;
  meaningfulTokens: readonly string[];
  roleFamilyIntent: RoleFamilyIntent;
  specializationIntent: SpecializationIntent;
  requestedSkills: readonly string[];
  disallowedSenioritySignals?: readonly SeniorityTarget[];
  flags?: Partial<
    Pick<
      QueryIntentV2,
      | "wantsBroadEngineering"
      | "wantsExplicitSoftwareEngineerTitle"
      | "wantsSoftwareEngineering"
      | "wantsEntryLevel"
      | "wantsExplicitNewGrad"
      | "explicitlyWantsSeniorPlus"
      | "explicitlyWantsSales"
      | "wantsSeniorIc"
      | "wantsManagement"
      | "isBroadCategoryQuery"
      | "isTitleOrSeniorityOnlyQuery"
    >
  >;
};

const INTENT_FIXTURES: readonly {
  query: string;
  expectation: IntentFixtureExpectation;
}[] = [
  {
    query: "backend engineer",
    expectation: {
      queryWithoutSkills: "backend engineer",
      queryShape: "compound",
      primaryRolePhrase: "backend engineer",
      titlePhraseQuery: "backend engineer",
      fullTitleQuery: "backend engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["backend", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: [],
      flags: {
        wantsBroadEngineering: true,
        wantsExplicitSoftwareEngineerTitle: false,
        wantsSoftwareEngineering: true,
        isBroadCategoryQuery: false,
      },
    },
  },
  {
    query: "backend engineer c",
    expectation: {
      queryWithoutSkills: "backend engineer",
      queryShape: "compound",
      primaryRolePhrase: "backend engineer",
      titlePhraseQuery: "backend engineer",
      fullTitleQuery: "backend engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["backend", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: ["C"],
    },
  },
  {
    query: "backend engineer c++",
    expectation: {
      queryWithoutSkills: "backend engineer",
      queryShape: "compound",
      primaryRolePhrase: "backend engineer",
      titlePhraseQuery: "backend engineer",
      fullTitleQuery: "backend engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["backend", "engineer", "c++"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: ["C++"],
    },
  },
  {
    query: "backend postgres",
    expectation: {
      queryWithoutSkills: "backend",
      queryShape: "broad_category",
      primaryRolePhrase: null,
      titlePhraseQuery: "backend",
      fullTitleQuery: "backend",
      hasTitleSpecialization: false,
      meaningfulTokens: ["backend", "postgres"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: ["PostgreSQL"],
      flags: {
        isBroadCategoryQuery: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "python software engineer",
    expectation: {
      queryWithoutSkills: "software engineer",
      queryShape: "compound",
      primaryRolePhrase: "software engineer",
      titlePhraseQuery: "software engineer",
      fullTitleQuery: "software engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["python", "software", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: ["Python"],
      flags: {
        wantsExplicitSoftwareEngineerTitle: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "software engineer",
    expectation: {
      queryWithoutSkills: "software engineer",
      queryShape: "compound",
      primaryRolePhrase: "software engineer",
      titlePhraseQuery: "software engineer",
      fullTitleQuery: "software engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["software", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: [],
      flags: {
        wantsExplicitSoftwareEngineerTitle: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "senior software engineer",
    expectation: {
      queryWithoutSkills: "senior software engineer",
      queryShape: "compound",
      primaryRolePhrase: "software engineer",
      titlePhraseQuery: "senior software engineer",
      fullTitleQuery: "senior software engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["senior", "software", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: [],
      disallowedSenioritySignals: ["entry", "manager", "director"],
      flags: {
        explicitlyWantsSeniorPlus: true,
        wantsSeniorIc: true,
        wantsExplicitSoftwareEngineerTitle: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "entry level software engineer",
    expectation: {
      queryWithoutSkills: "entry level software engineer",
      queryShape: "compound",
      primaryRolePhrase: "software engineer",
      titlePhraseQuery: "entry level software engineer",
      fullTitleQuery: "entry level software engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["entry", "software", "engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: [],
      disallowedSenioritySignals: [
        "senior",
        "staff",
        "principal",
        "manager",
        "director",
      ],
      flags: {
        wantsEntryLevel: true,
        wantsExplicitSoftwareEngineerTitle: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "new grad backend python",
    expectation: {
      queryWithoutSkills: "new grad backend",
      queryShape: "compound",
      primaryRolePhrase: "new grad",
      titlePhraseQuery: "new grad",
      fullTitleQuery: "new grad backend",
      hasTitleSpecialization: true,
      meaningfulTokens: ["new", "grad", "backend", "python"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: ["Python"],
      disallowedSenioritySignals: [
        "senior",
        "staff",
        "principal",
        "manager",
        "director",
      ],
      flags: {
        wantsEntryLevel: true,
        wantsExplicitNewGrad: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "director",
    expectation: {
      queryWithoutSkills: "director",
      queryShape: "title_seniority_only",
      primaryRolePhrase: null,
      titlePhraseQuery: "director",
      fullTitleQuery: "director",
      hasTitleSpecialization: false,
      meaningfulTokens: ["director"],
      roleFamilyIntent: "engineering_management",
      specializationIntent: null,
      requestedSkills: [],
      disallowedSenioritySignals: [
        "entry",
        "senior",
        "staff",
        "principal",
        "manager",
      ],
      flags: {
        wantsManagement: true,
        explicitlyWantsSeniorPlus: true,
        isTitleOrSeniorityOnlyQuery: true,
        wantsSoftwareEngineering: false,
      },
    },
  },
  {
    query: "engineer",
    expectation: {
      queryWithoutSkills: "engineer",
      queryShape: "broad_category",
      primaryRolePhrase: null,
      titlePhraseQuery: "engineer",
      fullTitleQuery: "engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["engineer"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: [],
      flags: {
        wantsBroadEngineering: true,
        wantsSoftwareEngineering: true,
        isBroadCategoryQuery: true,
      },
    },
  },
  {
    query: "software",
    expectation: {
      queryWithoutSkills: "software",
      queryShape: "broad_category",
      primaryRolePhrase: null,
      titlePhraseQuery: "software",
      fullTitleQuery: "software",
      hasTitleSpecialization: false,
      meaningfulTokens: ["software"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: null,
      requestedSkills: [],
      flags: {
        wantsSoftwareEngineering: true,
        isBroadCategoryQuery: true,
      },
    },
  },
  {
    query: "sales engineer",
    expectation: {
      queryWithoutSkills: "sales engineer",
      queryShape: "compound",
      primaryRolePhrase: "sales engineer",
      titlePhraseQuery: "sales engineer",
      fullTitleQuery: "sales engineer",
      hasTitleSpecialization: false,
      meaningfulTokens: ["sales", "engineer"],
      roleFamilyIntent: "sales",
      specializationIntent: null,
      requestedSkills: [],
      flags: {
        explicitlyWantsSales: true,
        wantsSoftwareEngineering: false,
        wantsBroadEngineering: false,
      },
    },
  },
  {
    query: "backend engineer, ai security",
    expectation: {
      queryWithoutSkills: "backend engineer ai security",
      queryShape: "compound",
      primaryRolePhrase: "backend engineer",
      titlePhraseQuery: "backend engineer",
      fullTitleQuery: "backend engineer ai security",
      hasTitleSpecialization: true,
      meaningfulTokens: ["backend", "engineer", "security"],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "backend",
      requestedSkills: [],
      flags: {
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "senior software engineer - ai code gen - agent engineer",
    expectation: {
      queryWithoutSkills: "senior software engineer ai code gen agent engineer",
      queryShape: "compound",
      primaryRolePhrase: "software engineer",
      titlePhraseQuery: "senior software engineer",
      fullTitleQuery: "senior software engineer ai code gen agent engineer",
      hasTitleSpecialization: true,
      meaningfulTokens: [
        "senior",
        "software",
        "engineer",
        "code",
        "gen",
        "agent",
        "engineer",
      ],
      roleFamilyIntent: "software_engineering",
      specializationIntent: "ai",
      requestedSkills: [],
      disallowedSenioritySignals: ["entry", "manager", "director"],
      flags: {
        explicitlyWantsSeniorPlus: true,
        wantsSeniorIc: true,
        wantsExplicitSoftwareEngineerTitle: true,
        wantsSoftwareEngineering: true,
      },
    },
  },
  {
    query: "asdf qwer zzzz",
    expectation: {
      queryWithoutSkills: "asdf qwer zzzz",
      queryShape: "compound",
      primaryRolePhrase: null,
      titlePhraseQuery: "asdf qwer zzzz",
      fullTitleQuery: "asdf qwer zzzz",
      hasTitleSpecialization: false,
      meaningfulTokens: ["asdf", "qwer", "zzzz"],
      roleFamilyIntent: null,
      specializationIntent: null,
      requestedSkills: [],
    },
  },
];

function intentFor(query: string): QueryIntentV2 {
  return parseQueryIntent(buildQuerySearchText(query));
}

describe("query intent fixtures", () => {
  it.each(INTENT_FIXTURES.map((fixture) => [fixture.query, fixture] as const))(
    "%s",
    (query, fixture) => {
      const intent = intentFor(query);

      expect(intent.normalizedQuery).toBe(buildQuerySearchText(query));
      expect(intent.queryWithoutSkills).toBe(fixture.expectation.queryWithoutSkills);

      expect(intent.queryShape).toBe(fixture.expectation.queryShape);
      expect(intent.primaryRolePhrase).toBe(fixture.expectation.primaryRolePhrase);
      expect(intent.titlePhraseQuery).toBe(fixture.expectation.titlePhraseQuery);
      expect(intent.fullTitleQuery).toBe(fixture.expectation.fullTitleQuery);
      expect(intent.hasTitleSpecialization).toBe(
        fixture.expectation.hasTitleSpecialization,
      );
      expect(intent.meaningfulTokens).toEqual(fixture.expectation.meaningfulTokens);
      expect(intent.roleFamilyIntent).toBe(fixture.expectation.roleFamilyIntent);
      expect(intent.specializationIntent).toBe(fixture.expectation.specializationIntent);
      expect(intent.requestedSkills).toEqual(fixture.expectation.requestedSkills);

      if (fixture.expectation.disallowedSenioritySignals) {
        expect(intent.disallowedSenioritySignals).toEqual(
          fixture.expectation.disallowedSenioritySignals,
        );
      }

      if (fixture.expectation.flags) {
        expect(intent).toMatchObject(fixture.expectation.flags);
      }
    },
  );

  it("derives queryWithoutSkills by stripping parsed skill tokens", () => {
    const intent = intentFor("backend engineer c++");
    expect(intent.queryWithoutSkills).toBe("backend engineer");
    expect(intent.fullTitleQuery).toBe("backend engineer");
  });
});
