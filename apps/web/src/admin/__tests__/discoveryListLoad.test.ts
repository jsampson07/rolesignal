import { describe, expect, it, vi } from "vitest";

import { createEmptyBulkConvertFeedback, reconcileBulkConvertState } from "../bulkConvertAdminState.js";
import {
  finalizeDiscoveryListLoadFlags,
  runActionableDiscoveriesLoad,
} from "../discoveryListLoad.js";
import type { DiscoveredCompanySourceResponse } from "../../types/source-discovery.js";

const discovery: DiscoveredCompanySourceResponse = {
  id: "disc_1",
  companyId: "company_1",
  companyName: "Acme",
  websiteUrl: null,
  careersUrl: "https://acme.example/careers",
  provider: "greenhouse",
  externalId: "acme",
  sourceUrl: "https://boards.greenhouse.io/acme",
  status: "pending",
  confidence: 0.9,
  evidence: null,
  errorMessage: null,
  convertedCompanySourceId: null,
  createdAt: "2026-06-15T12:00:00.000Z",
  updatedAt: "2026-06-15T12:00:00.000Z",
};

describe("finalizeDiscoveryListLoadFlags", () => {
  it("clears the refreshing flag when refreshing is true", () => {
    const setRefreshing = vi.fn();
    const setLoading = vi.fn();

    finalizeDiscoveryListLoadFlags(true, { setRefreshing, setLoading });

    expect(setRefreshing).toHaveBeenCalledWith(false);
    expect(setLoading).not.toHaveBeenCalled();
  });

  it("clears the loading flag when refreshing is false", () => {
    const setRefreshing = vi.fn();
    const setLoading = vi.fn();

    finalizeDiscoveryListLoadFlags(false, { setRefreshing, setLoading });

    expect(setLoading).toHaveBeenCalledWith(false);
    expect(setRefreshing).not.toHaveBeenCalled();
  });
});

describe("runActionableDiscoveriesLoad", () => {
  it("clears the refreshing flag even when isMounted becomes false before completion", async () => {
    const setRefreshing = vi.fn();
    const setLoading = vi.fn();
    const applySuccess = vi.fn();

    await runActionableDiscoveriesLoad({
      refreshing: true,
      isMounted: () => false,
      fetchActionable: async () => ({ discoveries: [discovery] }),
      setRefreshing,
      setLoading,
      clearError: vi.fn(),
      applySuccess,
      applyError: vi.fn(),
    });

    expect(setRefreshing).toHaveBeenCalledWith(true);
    expect(setRefreshing).toHaveBeenCalledWith(false);
    expect(applySuccess).not.toHaveBeenCalled();
  });

  it("applies success updates only when mounted", async () => {
    const applySuccess = vi.fn();

    await runActionableDiscoveriesLoad({
      refreshing: false,
      isMounted: () => true,
      fetchActionable: async () => ({ discoveries: [discovery] }),
      setRefreshing: vi.fn(),
      setLoading: vi.fn(),
      clearError: vi.fn(),
      applySuccess,
      applyError: vi.fn(),
    });

    expect(applySuccess).toHaveBeenCalledWith([discovery]);
  });

  it("clears the refreshing flag when the request fails and isMounted is false", async () => {
    const setRefreshing = vi.fn();
    const applyError = vi.fn();

    await runActionableDiscoveriesLoad({
      refreshing: true,
      isMounted: () => false,
      fetchActionable: async () => {
        throw new Error("network failed");
      },
      setRefreshing,
      setLoading: vi.fn(),
      clearError: vi.fn(),
      applySuccess: vi.fn(),
      applyError,
    });

    expect(setRefreshing).toHaveBeenCalledWith(false);
    expect(applyError).not.toHaveBeenCalled();
  });
});

describe("bulk convert admin state helpers", () => {
  it("createEmptyBulkConvertFeedback returns cleared feedback state", () => {
    expect(createEmptyBulkConvertFeedback()).toEqual({
      summary: null,
      rowResults: {},
      requestErrorMessage: null,
      recentBulkConvertFeedback: null,
    });
  });

  it("reconcileBulkConvertState drops selections and row results that are no longer actionable", () => {
    const result = reconcileBulkConvertState(
      ["disc_1", "disc_2"],
      {
        disc_1: {
          discoveryId: "disc_1",
          status: "succeeded",
          outcome: "created",
          discovery,
          companySource: {
            id: "src_1",
            companyId: "company_1",
            provider: "greenhouse",
            externalId: "acme",
            displayName: "Acme board",
            enabled: true,
            outcome: "created",
          },
        },
        disc_2: {
          discoveryId: "disc_2",
          status: "failed",
          code: "SOURCE_VERIFICATION_FAILED",
          error: "failed",
        },
      },
      [discovery],
    );

    expect(result.selectedDiscoveryIds).toEqual(["disc_1"]);
    expect(Object.keys(result.rowResults)).toEqual(["disc_1"]);
  });

  it("starting a new batch or manual refresh should replace prior feedback with empty state", () => {
    const prior = {
      summary: { total: 1, succeeded: 1, failed: 0, created: 1, reused: 0 },
      rowResults: {
        disc_1: {
          discoveryId: "disc_1",
          status: "succeeded" as const,
          outcome: "created" as const,
          discovery,
          companySource: {
            id: "src_1",
            companyId: "company_1",
            provider: "greenhouse" as const,
            externalId: "acme",
            displayName: "Acme board",
            enabled: true,
            outcome: "created" as const,
          },
        },
      },
      requestErrorMessage: "old error",
    };

    expect(createEmptyBulkConvertFeedback()).not.toEqual(prior);
    expect(createEmptyBulkConvertFeedback()).toEqual({
      summary: null,
      rowResults: {},
      requestErrorMessage: null,
      recentBulkConvertFeedback: null,
    });
  });
});
