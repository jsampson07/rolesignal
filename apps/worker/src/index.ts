import "./env.js";

import { createIngestionWorker } from "./create-ingestion-worker.js";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

console.log("[worker] starting ingestion worker");
console.log(`[worker] redis url: ${redisUrl}`);
console.log(
  "[worker] Redis must be running (docker compose up -d). See apps/worker/README.md.",
);

const worker = createIngestionWorker(redisUrl);

worker.on("completed", (job) => {
  console.log(`[worker] job ${job.id} completed (${job.name})`);
});

worker.on("failed", (job, error) => {
  console.error(
    `[worker] job ${job?.id ?? "unknown"} failed (${job?.name ?? "unknown"}):`,
    error,
  );
});

worker.on("error", (error) => {
  console.error("[worker] worker error (is Redis running?):", error);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[worker] received ${signal}, shutting down...`);
  await worker.close();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
