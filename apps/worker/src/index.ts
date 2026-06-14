import "./env.js";

import { createIngestionWorker } from "./create-ingestion-worker.js";
import { createSourceDiscoveryWorker } from "./create-source-discovery-worker.js";
import {
  parseIngestionSchedulerConfig,
  startScheduledIngestion,
  type ScheduledIngestionHandle,
} from "./scheduled-ingestion.js";
import {
  parseSavedSearchCheckSchedulerConfig,
  startScheduledSavedSearchChecks,
  type ScheduledSavedSearchCheckHandle,
} from "./scheduled-saved-search-checks.js";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const ingestionSchedulerConfig = parseIngestionSchedulerConfig(process.env);
const savedSearchCheckSchedulerConfig = parseSavedSearchCheckSchedulerConfig(process.env);

console.log("[worker] starting ingestion worker");
console.log("[worker] starting source discovery worker");
console.log(`[worker] redis url: ${redisUrl}`);
console.log(
  "[worker] Redis must be running (docker compose up -d). See apps/worker/README.md.",
);

const worker = createIngestionWorker(redisUrl);
const sourceDiscoveryWorker = createSourceDiscoveryWorker(redisUrl);

let ingestionSchedulerHandle: ScheduledIngestionHandle | null = null;
let savedSearchCheckSchedulerHandle: ScheduledSavedSearchCheckHandle | null = null;

if (ingestionSchedulerConfig.enabled) {
  ingestionSchedulerHandle = startScheduledIngestion({
    redisUrl,
    config: ingestionSchedulerConfig,
  });
} else {
  console.log(
    "[worker] scheduled ingestion disabled (set INGESTION_SCHEDULER_ENABLED=true to enable)",
  );
}

if (savedSearchCheckSchedulerConfig.enabled) {
  savedSearchCheckSchedulerHandle = startScheduledSavedSearchChecks({
    config: savedSearchCheckSchedulerConfig,
  });
} else {
  console.log(
    "[worker] scheduled saved-search checks disabled (set SAVED_SEARCH_CHECK_SCHEDULER_ENABLED=true to enable)",
  );
}

worker.on("completed", (job) => {
  console.log(`[worker] job ${job.id} completed (${job.name})`);
});

sourceDiscoveryWorker.on("completed", (job) => {
  console.log(`[worker] source discovery job ${job.id} completed (${job.name})`);
});

worker.on("failed", (job, error) => {
  console.error(
    `[worker] job ${job?.id ?? "unknown"} failed (${job?.name ?? "unknown"}):`,
    error,
  );
});

sourceDiscoveryWorker.on("failed", (job, error) => {
  console.error(
    `[worker] source discovery job ${job?.id ?? "unknown"} failed (${job?.name ?? "unknown"}):`,
    error,
  );
});

worker.on("error", (error) => {
  console.error("[worker] worker error (is Redis running?):", error);
});

sourceDiscoveryWorker.on("error", (error) => {
  console.error("[worker] source discovery worker error (is Redis running?):", error);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[worker] received ${signal}, shutting down...`);
  if (ingestionSchedulerHandle !== null) {
    await ingestionSchedulerHandle.stop();
  }
  if (savedSearchCheckSchedulerHandle !== null) {
    await savedSearchCheckSchedulerHandle.stop();
  }
  await worker.close();
  await sourceDiscoveryWorker.close();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
