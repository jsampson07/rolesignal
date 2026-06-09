import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import {
  IngestionEnqueueUnavailableError,
  ingestionEnqueueService,
} from "../services/ingestion-enqueue.service.js";
import {
  IngestionFailedError,
  IngestionServiceError,
} from "../services/ingestion.errors.js";
import { ingestionService } from "../services/ingestion.service.js";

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
