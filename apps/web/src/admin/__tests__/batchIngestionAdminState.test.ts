import { describe, expect, it } from "vitest";

import { buildRecentBatchIngestionFeedback } from "../batchIngestionAdminState.js";
import type { BatchIngestionRowResult } from "../../types/ingestion.js";

describe("buildRecentBatchIngestionFeedback", () => {
  it("maps queued and failed rows into recent batch ingestion receipts", () => {
    const results: BatchIngestionRowResult[] = [
      {
        companySourceId: "src_1",
        status: "queued",
        companyId: "company_1",
        companyName: "Orb",
        provider: "ashby",
        externalId: "orb",
        displayName: "Orb Ashby board",
        jobId: "job_1",
        queueName: "ingestion",
        jobName: "ingest-company-source",
        triggeredBy: "admin-ui",
        ingestionRunId: null,
      },
      {
        companySourceId: "src_2",
        status: "failed",
        code: "COMPANY_SOURCE_DISABLED",
        error: "disabled",
        companyId: "company_2",
        companyName: "Glass Health",
        provider: "lever",
        externalId: "glasshealth",
        displayName: null,
        ingestionRunId: null,
      },
    ];

    const feedback = buildRecentBatchIngestionFeedback(results);

    expect(feedback.queued).toEqual([
      {
        companySourceId: "src_1",
        companyId: "company_1",
        companyName: "Orb",
        provider: "ashby",
        externalId: "orb",
        displayName: "Orb Ashby board",
        jobId: "job_1",
      },
    ]);
    expect(feedback.failed).toEqual([
      {
        companySourceId: "src_2",
        companyName: "Glass Health",
        provider: "lever",
        externalId: "glasshealth",
        displayName: null,
        error: "disabled",
      },
    ]);
  });
});
