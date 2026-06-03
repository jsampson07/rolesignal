import "./env.js";

import {
  INGEST_COMPANY_SOURCE_JOB_NAME,
  createIngestionQueue,
} from "@rolesignal/ingestion-queue";

const companySourceId = process.argv[2]?.trim();

if (!companySourceId) {
  console.error("Usage: pnpm --filter @rolesignal/worker dev-enqueue -- <companySourceId>");
  process.exit(1);
}

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const queue = createIngestionQueue(redisUrl);

try {
  const job = await queue.add(INGEST_COMPANY_SOURCE_JOB_NAME, {
    companySourceId,
    triggeredBy: "dev-enqueue",
  });

  console.log(
    `[dev-enqueue] enqueued job id=${job.id} companySourceId=${companySourceId}`,
  );
} finally {
  await queue.close();
}
