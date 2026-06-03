import { UnrecoverableError } from "bullmq";

import {
  IngestionFailedError,
  IngestionServiceError,
  ingestionService,
} from "@rolesignal/api/ingestion";
import type { IngestCompanySourceJobData } from "@rolesignal/ingestion-queue";

export async function processIngestCompanySourceJob(
  data: IngestCompanySourceJobData,
): Promise<void> {
  const companySourceId = data.companySourceId?.trim();

  if (!companySourceId) {
    throw new UnrecoverableError("Job payload must include companySourceId");
  }

  const triggeredBy = data.triggeredBy?.trim() || "worker";

  try {
    const result = await ingestionService.ingestCompanySource(companySourceId, {
      triggeredBy,
    });

    console.log(
      `[worker] ingestion completed for ${companySourceId}: run=${result.ingestionRunId} fetched=${result.jobsFetched} created=${result.jobsCreated} updated=${result.jobsUpdated}`,
    );
  } catch (error) {
    if (error instanceof IngestionServiceError) {
      throw new UnrecoverableError(error.message);
    }

    if (error instanceof IngestionFailedError) {
      throw new UnrecoverableError(
        `Ingestion run ${error.ingestionRunId} failed: ${error.message}`,
      );
    }

    throw error;
  }
}
