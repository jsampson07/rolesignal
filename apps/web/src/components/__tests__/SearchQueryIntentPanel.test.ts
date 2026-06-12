import { describe, expect, it } from "vitest";

import { SEARCH_QUERY_INTENT_HEADING } from "../SearchQueryIntentPanel.js";

describe("SearchQueryIntentPanel", () => {
  it("uses the detected-from-search heading copy", () => {
    expect(SEARCH_QUERY_INTENT_HEADING).toBe("Detected from your search");
  });
});
