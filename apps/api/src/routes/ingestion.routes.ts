import { Router } from "express";

import {
  IngestionFailedError,
  IngestionServiceError,
} from "../services/ingestion.errors.js";
import { ingestionService } from "../services/ingestion.service.js";

const ingestionRouter = Router();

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

export { ingestionRouter };
