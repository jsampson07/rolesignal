import { describe, expect, it } from "vitest";

import {
  formatSourceHealthStatusLabel,
  sourceHealthClassName,
  sourceHealthListBadgeClassName,
} from "../sourceHealthDisplay.js";

describe("sourceHealthDisplay", () => {
  it("maps health statuses to CSS classes", () => {
    expect(sourceHealthClassName("healthy")).toBe("admin-source-health admin-source-health--healthy");
    expect(sourceHealthListBadgeClassName("failing")).toBe(
      "admin-source-list__badge admin-source-list__badge--health-failing",
    );
  });

  it("formats compact list labels", () => {
    expect(formatSourceHealthStatusLabel("never_run")).toBe("Never ingested");
    expect(formatSourceHealthStatusLabel("stale")).toBe("Stale");
  });
});
