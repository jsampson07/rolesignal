import { Router } from "express";

import { parseCompanySlugs } from "../search/parseCompanySlugs.js";
import { searchService } from "../services/search.service.js";

const searchRouter = Router();

searchRouter.get("/search", async (req, res) => {
  const queryParam = req.query.query;

  if (typeof queryParam !== "string" || queryParam.trim().length === 0) {
    res.status(400).json({ error: "query is required" });
    return;
  }

  const companySlugsParam = req.query.companySlugs;
  let companySlugs: string[] | undefined;

  if (typeof companySlugsParam === "string" && companySlugsParam.trim().length > 0) {
    const parsed = parseCompanySlugs(companySlugsParam);
    companySlugs = parsed.length > 0 ? parsed : undefined;
  }

  try {
    const results = await searchService.search(queryParam, { companySlugs });
    res.status(200).json(results);
  } catch (error) {
    console.error("GET /search failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { searchRouter };
