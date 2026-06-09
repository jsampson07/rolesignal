import { describe, expect, it } from "vitest";

import { normalizeIngestedJobTaxonomy } from "../normalize-ingested-job-taxonomy.js";

describe("normalizeIngestedJobTaxonomy", () => {
  describe("entry-level software engineering", () => {
    it.each([
      ["New Grad Software Engineer", "software_engineering", "entry"],
      ["Software Engineer, New Grad", "software_engineering", "entry"],
      ["Early Career Software Engineer", "software_engineering", "entry"],
      ["Software Engineer I", "software_engineering", "entry"],
      ["Associate Software Engineer", "software_engineering", "entry"],
      ["Junior Backend Engineer", "software_engineering", "entry"],
    ] as const)(
      'classifies "%s" as %s + %s',
      (title, roleFamily, seniority) => {
        expect(normalizeIngestedJobTaxonomy({ title })).toEqual({
          roleFamily,
          seniority,
        });
      },
    );

    it("classifies internship employment as entry for a generic software engineer title", () => {
      expect(
        normalizeIngestedJobTaxonomy({
          title: "Software Engineer",
          employmentType: "internship",
        }),
      ).toEqual({
        roleFamily: "software_engineering",
        seniority: "entry",
      });
    });

    it("classifies intern in the title as entry", () => {
      expect(normalizeIngestedJobTaxonomy({ title: "Software Engineering Intern" })).toEqual({
        roleFamily: "software_engineering",
        seniority: "entry",
      });
    });

    it.each([
      ["Expert Engineer", "senior"],
      ["Software Engineer", "entry"],
      ["Software Engineering Intern", "entry"],
      ["Engineering Intern", "entry"],
      ["Software Engineer Intern", "entry"],
    ] as const)(
      'with employmentType "internship", "%s" is classified as %s',
      (title, seniority) => {
        expect(
          normalizeIngestedJobTaxonomy({
            title,
            employmentType: "internship",
          }),
        ).toEqual({
          roleFamily: "software_engineering",
          seniority,
        });
      },
    );

    it.each([
      ["Senior Engineer", "senior"],
      ["Staff Engineer", "staff"],
    ] as const)(
      'does not classify "%s" as entry when commitment is internship',
      (title, seniority) => {
        expect(
          normalizeIngestedJobTaxonomy({
            title,
            employmentType: "internship",
          }),
        ).toEqual({
          roleFamily: "software_engineering",
          seniority,
        });
      },
    );
  });

  describe("senior-plus software engineering", () => {
    it.each([
      ["Senior Software Engineer", "software_engineering", "senior"],
      ["Staff Software Engineer", "software_engineering", "staff"],
      ["Principal Software Engineer", "software_engineering", "principal"],
      ["Staff Engineer", "software_engineering", "staff"],
    ] as const)(
      'classifies "%s" as %s + %s',
      (title, roleFamily, seniority) => {
        expect(normalizeIngestedJobTaxonomy({ title })).toEqual({
          roleFamily,
          seniority,
        });
      },
    );
  });

  describe("default mid IC software engineering", () => {
    it.each([
      ["Backend Engineer", "software_engineering", "mid"],
      ["Frontend Engineer", "software_engineering", "mid"],
      ["Full Stack Engineer", "software_engineering", "mid"],
    ] as const)(
      'classifies "%s" as %s + %s',
      (title, roleFamily, seniority) => {
        expect(normalizeIngestedJobTaxonomy({ title })).toEqual({
          roleFamily,
          seniority,
        });
      },
    );

    it("does not treat engineer ii as entry via engineer i substring", () => {
      expect(normalizeIngestedJobTaxonomy({ title: "Software Engineer II" })).toEqual({
        roleFamily: "software_engineering",
        seniority: "mid",
      });
    });
  });

  describe("engineering management", () => {
    it.each([
      ["Engineering Manager", "engineering_management", "manager"],
      ["Director of Engineering", "engineering_management", "director"],
    ] as const)(
      'classifies "%s" as %s + %s',
      (title, roleFamily, seniority) => {
        expect(normalizeIngestedJobTaxonomy({ title })).toEqual({
          roleFamily,
          seniority,
        });
      },
    );
  });

  describe("sales roles", () => {
    it("classifies Sales Engineer as sales, not software engineering", () => {
      expect(normalizeIngestedJobTaxonomy({ title: "Sales Engineer" })).toEqual({
        roleFamily: "sales",
        seniority: "mid",
      });
    });

    it("classifies Associate Sales Engineer as sales entry", () => {
      expect(normalizeIngestedJobTaxonomy({ title: "Associate Sales Engineer" })).toEqual({
        roleFamily: "sales",
        seniority: "entry",
      });
    });
  });

  describe("data and product roles", () => {
    it.each([
      ["Data Scientist", "data", "mid"],
      ["Product Manager", "product", "mid"],
      ["Data Engineer", "software_engineering", "mid"],
    ] as const)(
      'classifies "%s" as %s + %s',
      (title, roleFamily, seniority) => {
        expect(normalizeIngestedJobTaxonomy({ title })).toEqual({
          roleFamily,
          seniority,
        });
      },
    );
  });

  describe("unknown titles", () => {
    it("returns null taxonomy for unrecognized titles", () => {
      expect(normalizeIngestedJobTaxonomy({ title: "Marketing Coordinator" })).toEqual({
        roleFamily: null,
        seniority: null,
      });
    });
  });
});
