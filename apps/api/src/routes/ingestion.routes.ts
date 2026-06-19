import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import { companySourceManagementService } from "../services/company-source-management.service.js";
import {
  IngestionEnqueueUnavailableError,
  ingestionEnqueueService,
} from "../services/ingestion-enqueue.service.js";
import { ingestionBatchEnqueueService } from "../services/ingestion-batch-enqueue.service.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../services/ingestion.errors.js";
import { ingestionService } from "../services/ingestion.service.js";
import {
  parseSourceHealthRecentWindowHours,
  sourceHealthOverviewService,
} from "../services/source-health-overview.service.js";
import { BATCH_INGESTION_MAX_SOURCES } from "../types/ingestion-batch.types.js";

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

function parseBatchIngestionCompanySourceIds(body: unknown): unknown {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  return (body as { companySourceIds?: unknown }).companySourceIds;
}

function parseTriggeredBy(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }

  const value = (body as { triggeredBy?: unknown }).triggeredBy;
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const ingestionRouter = Router();

ingestionRouter.use(requireAdmin);

ingestionRouter.get("/source-health", async (req, res) => {
  const recentWindowHours = parseSourceHealthRecentWindowHours(req.query);

  if (recentWindowHours === "invalid") {
    res.status(400).json({
      error: 'Query parameter "recentHours" must be a positive integer',
    });
    return;
  }

  try {
    const overview = await sourceHealthOverviewService.getSourceHealthOverview({
      recentWindowHours,
    });
    res.status(200).json(overview);
  } catch (error) {
    console.error("GET /ingestion/source-health failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.get("/sources", async (req, res) => {
  try {
    const result = await companySourceManagementService.listAllCompanySourcesForIngestion({
      limit: parseListLimit(req.query),
    });
    res.status(200).json(result);
  } catch (error) {
    console.error("GET /ingestion/sources failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.post("/sources/batch-runs", async (req, res) => {
  const triggeredBy = parseTriggeredBy(req.body);

  try {
    const result = await ingestionBatchEnqueueService.batchEnqueueCompanySourceIngestion(
      parseBatchIngestionCompanySourceIds(req.body),
      triggeredBy !== undefined ? { triggeredBy } : undefined,
    );

    if (result === "invalid") {
      res.status(400).json({
        error:
          'Request body must include a non-empty "companySourceIds" array of non-empty strings',
      });
      return;
    }

    if (result === "too_many") {
      res.status(400).json({
        error: `Batch ingestion supports at most ${BATCH_INGESTION_MAX_SOURCES} sources per request`,
      });
      return;
    }

    res.status(202).json(result);
  } catch (error) {
    console.error("POST /ingestion/sources/batch-runs failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.get("/sources/:companySourceId/runs", async (req, res) => {
  const { companySourceId } = req.params;

  try {
    const result = await ingestionService.listIngestionRunsForCompanySource(
      companySourceId,
      { limit: req.query.limit },
    );
    res.status(200).json(result);
  } catch (error) {
    if (
      error instanceof IngestionServiceError &&
      error.code === "COMPANY_SOURCE_NOT_FOUND"
    ) {
      res.status(404).json({ error: error.message });
      return;
    }

    console.error(
      `GET /ingestion/sources/${companySourceId}/runs failed:`,
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.get("/runs/:ingestionRunId", async (req, res) => {
  const { ingestionRunId } = req.params;

  try {
    const run = await ingestionService.getIngestionRunById(ingestionRunId);
    res.status(200).json(run);
  } catch (error) {
    if (
      error instanceof IngestionServiceError &&
      error.code === "INGESTION_RUN_NOT_FOUND"
    ) {
      res.status(404).json({ error: error.message });
      return;
    }

    console.error(`GET /ingestion/runs/${ingestionRunId} failed:`, error);
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.post("/sources/:companySourceId/run", async (req, res) => {
  const { companySourceId } = req.params;

  try {
    const result = await ingestionService.ingestCompanySource(companySourceId, {
      triggeredBy: "manual",
    });
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof IngestionServiceError) {
      if (error.code === "COMPANY_SOURCE_NOT_FOUND") {
        res.status(404).json({ error: error.message });
        return;
      }

      if (error.code === "COMPANY_SOURCE_DISABLED") {
        res.status(409).json({ error: error.message });
        return;
      }
    }

    if (error instanceof IngestionFailedError) {
      res.status(500).json({
        error: error.message,
        ingestionRunId: error.ingestionRunId,
      });
      return;
    }

    console.error(
      `POST /ingestion/sources/${companySourceId}/run failed:`,
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
});

ingestionRouter.post("/sources/:companySourceId/enqueue", async (req, res) => {
  const { companySourceId } = req.params;
  const triggeredBy = parseTriggeredBy(req.body);

  try {
    const result = await ingestionEnqueueService.enqueueCompanySourceIngestion(
      companySourceId,
      triggeredBy !== undefined ? { triggeredBy } : undefined,
    );
    res.status(202).json(result);
  } catch (error) {
    if (error instanceof IngestionServiceError) {
      if (error.code === "COMPANY_SOURCE_NOT_FOUND") {
        res.status(404).json({ error: error.message });
        return;
      }

      if (error.code === "COMPANY_SOURCE_DISABLED") {
        res.status(409).json({ error: error.message });
        return;
      }
    }

    if (error instanceof IngestionEnqueueUnavailableError) {
      res.status(503).json({ error: error.message });
      return;
    }

    console.error(
      `POST /ingestion/sources/${companySourceId}/enqueue failed:`,
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
});

export { ingestionRouter };
