import { describe, expect, it } from "vitest";

import {
  adminStatusBannerClassName,
  resolveOutcomeBannerVariant,
} from "../adminStatusBanner.js";

describe("adminStatusBannerClassName", () => {
  it("returns shared banner classes for each variant", () => {
    expect(adminStatusBannerClassName("success")).toBe(
      "admin-status-banner admin-status-banner--success",
    );
    expect(adminStatusBannerClassName("error")).toBe(
      "admin-status-banner admin-status-banner--error",
    );
    expect(adminStatusBannerClassName("warning")).toBe(
      "admin-status-banner admin-status-banner--warning",
    );
    expect(adminStatusBannerClassName("info")).toBe(
      "admin-status-banner admin-status-banner--info",
    );
  });

  it("supports compact inline banners", () => {
    expect(adminStatusBannerClassName("info", { inline: true })).toBe(
      "admin-status-banner admin-status-banner--info admin-status-banner--inline",
    );
  });
});

describe("resolveOutcomeBannerVariant", () => {
  it("maps full success, full failure, and partial outcomes", () => {
    expect(resolveOutcomeBannerVariant(3, 0)).toBe("success");
    expect(resolveOutcomeBannerVariant(0, 2)).toBe("error");
    expect(resolveOutcomeBannerVariant(2, 1)).toBe("warning");
  });
});
