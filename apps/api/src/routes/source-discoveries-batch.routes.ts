import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import { sourceDiscoveryBatchService } from "../services/source-discovery-batch.service.js";
import {
  SourceDiscoveryBatchError,
  SourceDiscoveryBatchEnqueueUnavailableError,
} from "../services/source-discovery-batch.errors.js";
import { sourceDiscoveryReviewService } from "../services/source-discovery-review.service.js";
import type { SourceDiscoveryBatchScope } from "../types/source-discovery-batch.types.js";
import { BULK_CONVERT_MAX_DISCOVERIES } from "../types/source-discovery-bulk-convert.types.js";

function parseScope(body: unknown): SourceDiscoveryBatchScope | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  const scope = (body as { scope?: unknown }).scope;
  if (scope === undefined) {
    return undefined;
  }

  if (typeof scope !== "string") {
    return scope as SourceDiscoveryBatchScope;
  }

  return scope as SourceDiscoveryBatchScope;
}

function parseCompanyIds(body: unknown): unknown {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  return (body as { companyIds?: unknown }).companyIds;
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

function parseBulkConvertDiscoveryIds(body: unknown): unknown {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  return (body as { discoveryIds?: unknown }).discoveryIds;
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

    if (
      error.code === "INVALID_REQUEST" ||
      error.code === "INVALID_COMPANY_IDS" ||
      error.code === "UNKNOWN_COMPANY_IDS" ||
      error.code === "INELIGIBLE_COMPANY_IDS"
    ) {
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

sourceDiscoveriesBatchRouter.get("/actionable", async (req, res) => {
  try {
    const result = await sourceDiscoveryReviewService.listActionableDiscoveries({
      limit: parseListLimit(req.query),
    });
    res.status(200).json(result);
  } catch (error) {
    console.error("GET /source-discoveries/actionable failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

sourceDiscoveriesBatchRouter.post("/bulk-convert", async (req, res) => {
  try {
    const result = await sourceDiscoveryReviewService.bulkConvertDiscoveries(
      parseBulkConvertDiscoveryIds(req.body),
    );

    if (result === "invalid") {
      res.status(400).json({
        error:
          'Request body must include a non-empty "discoveryIds" array of non-empty strings',
      });
      return;
    }

    if (result === "too_many") {
      res.status(400).json({
        error: `Bulk conversion supports at most ${BULK_CONVERT_MAX_DISCOVERIES} discoveries per request`,
      });
      return;
    }

    res.status(200).json(result);
  } catch (error) {
    console.error("POST /source-discoveries/bulk-convert failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

sourceDiscoveriesBatchRouter.post("/batch-runs", async (req, res) => {
  try {
    const result = await sourceDiscoveryBatchService.createBatchRun({
      scope: parseScope(req.body),
      companyIds: parseCompanyIds(req.body),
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
