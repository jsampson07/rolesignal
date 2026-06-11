import { Router, type Response } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { SavedSearchError } from "../services/saved-search.errors.js";
import { savedSearchService } from "../services/saved-search.service.js";
import type {
  CreateSavedSearchInput,
  UpdateSavedSearchInput,
} from "../types/saved-search.types.js";

const savedSearchesRouter = Router();

savedSearchesRouter.use(requireAuth);

function parseCompanySlugsField(value: unknown): string[] | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value)) {
    return null;
  }

  for (const entry of value) {
    if (typeof entry !== "string") {
      return null;
    }
  }

  return value;
}

function parseCreateSavedSearchBody(body: unknown): CreateSavedSearchInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as {
    name?: unknown;
    query?: unknown;
    companySlugs?: unknown;
  };

  if (typeof record.query !== "string") {
    return null;
  }

  const companySlugs = parseCompanySlugsField(record.companySlugs);
  if (companySlugs === null) {
    return null;
  }

  const parsed: CreateSavedSearchInput = {
    query: record.query,
    ...(companySlugs !== undefined ? { companySlugs } : {}),
  };

  if ("name" in record) {
    if (record.name !== null && typeof record.name !== "string") {
      return null;
    }

    parsed.name = record.name as string | null;
  }

  return parsed;
}

function parseUpdateSavedSearchBody(body: unknown): UpdateSavedSearchInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as {
    name?: unknown;
    query?: unknown;
    companySlugs?: unknown;
  };

  const update: UpdateSavedSearchInput = {};
  let hasField = false;

  if ("name" in record) {
    if (record.name !== null && typeof record.name !== "string") {
      return null;
    }

    update.name = record.name as string | null;
    hasField = true;
  }

  if ("query" in record) {
    if (typeof record.query !== "string") {
      return null;
    }

    update.query = record.query;
    hasField = true;
  }

  if ("companySlugs" in record) {
    const companySlugs = parseCompanySlugsField(record.companySlugs);
    if (companySlugs === null) {
      return null;
    }

    update.companySlugs = companySlugs;
    hasField = true;
  }

  return hasField ? update : null;
}

function respondToSavedSearchError(error: unknown, res: Response, routeLabel: string): void {
  if (error instanceof SavedSearchError) {
    if (error.code === "INVALID_INPUT") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

savedSearchesRouter.get("/", async (req, res) => {
  try {
    const savedSearches = await savedSearchService.listSavedSearches(req.userId!);
    res.status(200).json({ savedSearches });
  } catch (error) {
    respondToSavedSearchError(error, res, "GET /saved-searches");
  }
});

savedSearchesRouter.post("/", async (req, res) => {
  const body = parseCreateSavedSearchBody(req.body);

  if (body === null) {
    res.status(400).json({
      error: 'Request body must include a "query" string',
    });
    return;
  }

  try {
    const savedSearch = await savedSearchService.createSavedSearch(req.userId!, body);
    res.status(201).json({ savedSearch });
  } catch (error) {
    respondToSavedSearchError(error, res, "POST /saved-searches");
  }
});

savedSearchesRouter.get("/:id/runs", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await savedSearchService.listSavedSearchRuns(id, req.userId!);
    res.status(200).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "GET /saved-searches/:id/runs");
  }
});

savedSearchesRouter.get("/:id/runs/:runId", async (req, res) => {
  const { id, runId } = req.params;

  try {
    const result = await savedSearchService.getSavedSearchRun(id, req.userId!, runId);
    res.status(200).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "GET /saved-searches/:id/runs/:runId");
  }
});

savedSearchesRouter.post("/:id/runs", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await savedSearchService.createSavedSearchRun(id, req.userId!);
    res.status(201).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "POST /saved-searches/:id/runs");
  }
});

savedSearchesRouter.post("/:id/acknowledge-alerts", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await savedSearchService.acknowledgeSavedSearchAlerts(id, req.userId!);
    res.status(200).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "POST /saved-searches/:id/acknowledge-alerts");
  }
});

savedSearchesRouter.post("/:id/view-new-matches", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await savedSearchService.viewSavedSearchNewMatches(id, req.userId!);
    res.status(200).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "POST /saved-searches/:id/view-new-matches");
  }
});

savedSearchesRouter.post("/:id/run", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await savedSearchService.runSavedSearch(id, req.userId!);
    res.status(200).json(result);
  } catch (error) {
    respondToSavedSearchError(error, res, "POST /saved-searches/:id/run");
  }
});

savedSearchesRouter.get("/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const savedSearch = await savedSearchService.getSavedSearch(id, req.userId!);
    res.status(200).json({ savedSearch });
  } catch (error) {
    respondToSavedSearchError(error, res, "GET /saved-searches/:id");
  }
});

savedSearchesRouter.patch("/:id", async (req, res) => {
  const { id } = req.params;
  const body = parseUpdateSavedSearchBody(req.body);

  if (body === null) {
    res.status(400).json({
      error:
        'Request body must include at least one of "name", "query", or "companySlugs"',
    });
    return;
  }

  try {
    const savedSearch = await savedSearchService.updateSavedSearch(id, req.userId!, body);
    res.status(200).json({ savedSearch });
  } catch (error) {
    respondToSavedSearchError(error, res, "PATCH /saved-searches/:id");
  }
});

savedSearchesRouter.delete("/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await savedSearchService.deleteSavedSearch(id, req.userId!);
    res.status(204).send();
  } catch (error) {
    respondToSavedSearchError(error, res, "DELETE /saved-searches/:id");
  }
});

export { savedSearchesRouter };
