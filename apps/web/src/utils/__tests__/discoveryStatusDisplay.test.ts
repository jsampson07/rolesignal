import { describe, expect, it } from "vitest";

import {
  discoveryStatusClassName,
  formatDiscoveryStatusLabel,
  isActionableDiscoveryStatus,
} from "../discoveryStatusDisplay.js";

describe("discoveryStatusDisplay", () => {
  describe("isActionableDiscoveryStatus", () => {
    it("returns true for pending and failed statuses", () => {
      expect(isActionableDiscoveryStatus("pending")).toBe(true);
      expect(isActionableDiscoveryStatus("failed")).toBe(true);
    });

    it("returns false for converted and rejected statuses", () => {
      expect(isActionableDiscoveryStatus("converted")).toBe(false);
      expect(isActionableDiscoveryStatus("rejected")).toBe(false);
    });
  });

  describe("formatDiscoveryStatusLabel", () => {
    it("formats known statuses", () => {
      expect(formatDiscoveryStatusLabel("pending")).toBe("Pending");
      expect(formatDiscoveryStatusLabel("converted")).toBe("Converted");
    });
  });

  describe("discoveryStatusClassName", () => {
    it("maps statuses to CSS classes", () => {
      expect(discoveryStatusClassName("pending")).toBe(
        "admin-discovery-status admin-discovery-status--pending",
      );
      expect(discoveryStatusClassName("failed")).toBe(
        "admin-discovery-status admin-discovery-status--failed",
      );
      expect(discoveryStatusClassName("converted")).toBe(
        "admin-discovery-status admin-discovery-status--converted",
      );
      expect(discoveryStatusClassName("rejected")).toBe(
        "admin-discovery-status admin-discovery-status--rejected",
      );
    });
  });
});
