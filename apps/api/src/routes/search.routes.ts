import { Router } from "express";

import { optionalAuth } from "../middleware/auth.middleware.js";
import { parseCompanySlugs } from "../search/parseCompanySlugs.js";
import {
  parseSearchPagination,
  SearchPaginationParseError,
} from "../search/parseSearchPagination.js";
import { searchService } from "../services/search.service.js";

const searchRouter = Router();

searchRouter.get("/search", optionalAuth, async (req, res) => {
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

  let pagination;
  try {
    const parsedPagination = parseSearchPagination({
      limit: req.query.limit,
      offset: req.query.offset,
    });
    pagination = {
      mode: "paginated" as const,
      limit: parsedPagination.limit,
      offset: parsedPagination.offset,
    };
  } catch (error) {
    if (error instanceof SearchPaginationParseError) {
      res.status(400).json({ error: error.message });
      return;
    }

    throw error;
  }

  try {
    const results = await searchService.search(queryParam, {
      companySlugs,
      pagination,
      ...(req.userId !== undefined ? { userId: req.userId } : {}),
    });
    res.status(200).json(results);
  } catch (error) {
    console.error("GET /search failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { searchRouter };
