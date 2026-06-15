import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SourceDiscoveryBulkConvertPanel } from "../admin/SourceDiscoveryBulkConvertPanel.js";
import type { RecentBulkConvertFeedback } from "../../types/source-discovery.js";

const recentBulkConvertFeedback: RecentBulkConvertFeedback = {
  succeeded: [
    {
      discoveryId: "disc_1",
      companyId: "company_1",
      companyName: "Orb",
      provider: "ashby",
      externalId: "orb",
      sourceUrl: "https://jobs.ashbyhq.com/orb",
      outcome: "created",
      companySourceId: "src_1",
    },
  ],
  failed: [],
};

const baseProps = {
  discoveries: [],
  selectedDiscoveryIds: [],
  rowResults: {},
  convertSummary: {
    total: 1,
    succeeded: 1,
    failed: 0,
    created: 1,
    reused: 0,
  },
  recentBulkConvertFeedback: null,
  isLoading: false,
  isRefreshing: false,
  isConverting: false,
  errorMessage: null,
  convertRequestErrorMessage: null,
  onRefresh: () => {},
  onToggleDiscovery: () => {},
  onSelectAll: () => {},
  onClearSelection: () => {},
  onConvertSelected: () => {},
};

describe("SourceDiscoveryBulkConvertPanel", () => {
  it("renders the converted sources receipt with company, provider, and outcome", () => {
    const html = renderToStaticMarkup(
      createElement(SourceDiscoveryBulkConvertPanel, {
        ...baseProps,
        recentBulkConvertFeedback,
      }),
    );

    expect(html).toContain("Converted sources");
    expect(html).toContain("Orb · Ashby · created");
    expect(html).toContain("https://jobs.ashbyhq.com/orb");
  });

  it("hides the converted sources section when recent feedback is absent", () => {
    const html = renderToStaticMarkup(
      createElement(SourceDiscoveryBulkConvertPanel, baseProps),
    );

    expect(html).not.toContain("Converted sources");
  });

  it("renders a compact failed conversions section when failures are present", () => {
    const html = renderToStaticMarkup(
      createElement(SourceDiscoveryBulkConvertPanel, {
        ...baseProps,
        recentBulkConvertFeedback: {
          succeeded: [],
          failed: [
            {
              discoveryId: "disc_2",
              companyName: "Bad Co",
              provider: "greenhouse",
              externalId: "badco",
              sourceUrl: "https://boards.greenhouse.io/badco",
              error: "Unable to verify this Greenhouse source.",
            },
          ],
        },
      }),
    );

    expect(html).toContain("Failed conversions");
    expect(html).toContain("Bad Co · Greenhouse");
    expect(html).toContain("Unable to verify this Greenhouse source.");
  });
});
