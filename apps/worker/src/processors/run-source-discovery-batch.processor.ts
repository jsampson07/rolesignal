import { UnrecoverableError } from "bullmq";

import {
  SourceDiscoveryBatchError,
  sourceDiscoveryBatchService,
} from "@rolesignal/api/source-discovery-batch";
import type { RunSourceDiscoveryBatchJobData } from "@rolesignal/ingestion-queue";

export async function processRunSourceDiscoveryBatchJob(
  data: RunSourceDiscoveryBatchJobData,
): Promise<void> {
  const runId = data.runId?.trim();

  if (!runId) {
    throw new UnrecoverableError("Job payload must include runId");
  }

  try {
    const result = await sourceDiscoveryBatchService.executeBatchRun(runId);

    console.log(
      `[worker] source discovery batch completed for ${runId}: status=${result.status} scanned=${result.companiesScanned} failed=${result.companiesFailed} candidatesCreated=${result.candidatesCreated} candidatesUpdated=${result.candidatesUpdated}`,
    );
  } catch (error) {
    if (error instanceof SourceDiscoveryBatchError) {
      throw new UnrecoverableError(error.message);
    }

    throw error;
  }
}
