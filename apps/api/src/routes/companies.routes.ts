import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import { companyService } from "../services/company.service.js";
import { CompanyError } from "../services/company.errors.js";
import type { CreateCompanyInput } from "../types/company.types.js";
import { companySourcesRouter } from "./company-sources.routes.js";
import { sourceDiscoveriesRouter } from "./source-discoveries.routes.js";

const companiesRouter = Router();

companiesRouter.use("/:companyId/sources", companySourcesRouter);
companiesRouter.use("/:companyId/source-discoveries", sourceDiscoveriesRouter);

function parseCreateCompanyBody(body: unknown): CreateCompanyInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as {
    name?: unknown;
    slug?: unknown;
    websiteUrl?: unknown;
    careersUrl?: unknown;
  };

  if (typeof record.name !== "string") {
    return null;
  }

  const name = record.name.trim();
  if (name.length === 0) {
    return null;
  }

  const parsed: CreateCompanyInput = { name };

  if (record.slug !== undefined) {
    if (typeof record.slug !== "string") {
      return null;
    }

    const slug = record.slug.trim();
    if (slug.length > 0) {
      parsed.slug = slug;
    }
  }

  if (record.websiteUrl !== undefined) {
    if (record.websiteUrl === null) {
      parsed.websiteUrl = null;
    } else if (typeof record.websiteUrl === "string") {
      const websiteUrl = record.websiteUrl.trim();
      parsed.websiteUrl = websiteUrl.length > 0 ? websiteUrl : null;
    } else {
      return null;
    }
  }

  if (record.careersUrl !== undefined) {
    if (record.careersUrl === null) {
      parsed.careersUrl = null;
    } else if (typeof record.careersUrl === "string") {
      const careersUrl = record.careersUrl.trim();
      parsed.careersUrl = careersUrl.length > 0 ? careersUrl : null;
    } else {
      return null;
    }
  }

  return parsed;
}

function respondToCompanyError(error: unknown, res: import("express").Response): void {
  if (error instanceof CompanyError) {
    if (error.code === "INVALID_INPUT") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "DUPLICATE_SLUG") {
      res.status(409).json({ error: error.message });
      return;
    }
  }

  console.error("POST /companies failed:", error);
  res.status(500).json({ error: "Internal server error" });
}

companiesRouter.get("/", async (_req, res) => {
  try {
    const companies = await companyService.listCompanies();
    res.status(200).json({ companies });
  } catch (error) {
    console.error("GET /companies failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

companiesRouter.post("/", requireAdmin, async (req, res) => {
  const body = parseCreateCompanyBody(req.body);

  if (body === null) {
    res.status(400).json({
      error: 'Request body must include a non-empty "name" string',
    });
    return;
  }

  try {
    const company = await companyService.createCompany(body);
    res.status(201).json({ company });
  } catch (error) {
    respondToCompanyError(error, res);
  }
});

export { companiesRouter };
