import { describe, expect, it } from "vitest";

import {
  classifyMatchTier,
  classifyPrimaryMatchCategory,
  compareMatchCategoryOrder,
} from "../classifyMatchPresentation.js";
import { parseQueryIntent } from "../parseQueryIntent.js";

describe("classifyMatchTier", () => {
  it("classifies strong matches at 75 and above", () => {
    expect(classifyMatchTier(100)).toBe("strong");
    expect(classifyMatchTier(75)).toBe("strong");
  });

  it("classifies good matches between 50 and 74", () => {
    expect(classifyMatchTier(74)).toBe("good");
    expect(classifyMatchTier(50)).toBe("good");
  });

  it("classifies possible matches between 25 and 49", () => {
    expect(classifyMatchTier(49)).toBe("possible");
    expect(classifyMatchTier(25)).toBe("possible");
  });

  it("classifies weak matches below 25", () => {
    expect(classifyMatchTier(24)).toBe("weak");
    expect(classifyMatchTier(15)).toBe("weak");
  });
});

describe("classifyPrimaryMatchCategory", () => {
  it("treats generic SWE queries as strict matches", () => {
    const intent = parseQueryIntent("entry level software engineer");

    expect(
      classifyPrimaryMatchCategory(
        intent,
        ["software engineering role family", "entry-level seniority"],
        [],
      ),
    ).toBe("strict");
  });

  it("treats explicit backend alignment as strict for backend queries", () => {
    const intent = parseQueryIntent("entry level backend");

    expect(
      classifyPrimaryMatchCategory(intent, ["backend specialization alignment"], []),
    ).toBe("strict");
  });

  it("treats adjacent specialization as related", () => {
    const intent = parseQueryIntent("entry level frontend");

    expect(
      classifyPrimaryMatchCategory(
        intent,
        ["adjacent frontend specialization alignment"],
        [],
      ),
    ).toBe("related");
  });

  it("does not treat generic SWE penalties as strict alignment", () => {
    const intent = parseQueryIntent("entry level backend");

    expect(
      classifyPrimaryMatchCategory(
        intent,
        ["software engineering role family"],
        ["generic software role without backend specialization evidence"],
      ),
    ).toBe("related");
  });
});

describe("compareMatchCategoryOrder", () => {
  it("orders strict before related and fallback", () => {
    expect(compareMatchCategoryOrder("strict", "related")).toBeLessThan(0);
    expect(compareMatchCategoryOrder("related", "broader_fallback")).toBeLessThan(0);
    expect(compareMatchCategoryOrder("broader_fallback", "strict")).toBeGreaterThan(0);
  });
});
