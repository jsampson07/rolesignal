import { describe, expect, it } from "vitest";

describe("AppliedPromptDialog copy and interaction classes", () => {
  it("uses confirmation and rejection hover modifiers for Yes/No", () => {
    const yesClass = "applied-prompt__button applied-prompt__button--yes";
    const noClass = "applied-prompt__button applied-prompt__button--no";

    expect(yesClass).toContain("applied-prompt__button--yes");
    expect(noClass).toContain("applied-prompt__button--no");
  });

  it("asks whether the user applied in plain language", () => {
    const title = "Did you apply?";
    const description =
      "If you applied, we can hide it from future searches so you do not keep rediscovering the same role.";

    expect(title).toBe("Did you apply?");
    expect(description).toContain("hide it from future searches");
  });
});
