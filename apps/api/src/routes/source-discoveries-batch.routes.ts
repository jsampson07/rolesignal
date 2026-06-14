import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import { sourceDiscoveryBatchService } from "../services/source-discovery-batch.service.js";
import {
  SourceDiscoveryBatchError,
  SourceDiscoveryBatchEnqueueUnavailableError,
} from "../services/source-discovery-batch.errors.js";
import { SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL } from "../types/source-discovery-batch.types.js";
import type { SourceDiscoveryBatchScope } from "../types/source-discovery-batch.types.js";

function parseScope(body: unknown): SourceDiscoveryBatchScope | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  const scope = (body as { scope?: unknown }).scope;
  if (scope === undefined) {
    return undefined;
  }

  if (scope === SOURCE_DISCOVERY_BATCH_SCOPE_ALL_WITH_CAREERS_URL) {
    return scope;
  }

  return scope as SourceDiscoveryBatchScope;
}

function parseListLimit(query: unknown): number | undefined {
  if (typeof query !== "object" || query === null) {
    return undefined;
  }

  const raw = (query as { limit?: unknown }).limit;
  if (typeof raw !== "string") {
    return undefined;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  return parsed;
}

function respondToSourceDiscoveryBatchError(
  error: unknown,
  res: import("express").Response,
  routeLabel: string,
): void {
  if (error instanceof SourceDiscoveryBatchError) {
    if (error.code === "RUN_NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }

    if (error.code === "INVALID_SCOPE") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "BATCH_ALREADY_RUNNING") {
      res.status(409).json({
        error: error.message,
        activeRun: error.activeRun ?? null,
      });
      return;
    }
  }

  if (error instanceof SourceDiscoveryBatchEnqueueUnavailableError) {
    res.status(503).json({ error: error.message });
    return;
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

const sourceDiscoveriesBatchRouter = Router();

sourceDiscoveriesBatchRouter.use(requireAdmin);

sourceDiscoveriesBatchRouter.post("/batch-runs", async (req, res) => {
  try {
    const result = await sourceDiscoveryBatchService.createBatchRun({
      scope: parseScope(req.body),
    });
    res.status(202).json(result);
  } catch (error) {
    respondToSourceDiscoveryBatchError(
      error,
      res,
      "POST /source-discoveries/batch-runs",
    );
  }
});

sourceDiscoveriesBatchRouter.get("/batch-runs", async (req, res) => {
  try {
    const result = await sourceDiscoveryBatchService.listBatchRuns(parseListLimit(req.query));
    res.status(200).json(result);
  } catch (error) {
    respondToSourceDiscoveryBatchError(
      error,
      res,
      "GET /source-discoveries/batch-runs",
    );
  }
});

sourceDiscoveriesBatchRouter.get("/batch-runs/:runId", async (req, res) => {
  const { runId } = req.params;

  try {
    const result = await sourceDiscoveryBatchService.getBatchRun(runId);
    res.status(200).json(result);
  } catch (error) {
    respondToSourceDiscoveryBatchError(
      error,
      res,
      `GET /source-discoveries/batch-runs/${runId}`,
    );
  }
});

export { sourceDiscoveriesBatchRouter };
