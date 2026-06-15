import { Router } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import type { CompanyListScope } from "../services/company.service.js";
import { companyService } from "../services/company.service.js";
import { CompanyError } from "../services/company.errors.js";
import {
  BULK_IMPORT_MAX_ROWS,
  type BulkImportCompanyRow,
} from "../types/company-bulk-import.types.js";
import type { CreateCompanyInput, UpdateCompanyInput } from "../types/company.types.js";
import { companySourcesRouter } from "./company-sources.routes.js";
import { sourceDiscoveriesRouter } from "./source-discoveries.routes.js";

const companiesRouter = Router();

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

function parseUpdateCompanyBody(body: unknown): UpdateCompanyInput | null | "empty" {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as {
    name?: unknown;
    websiteUrl?: unknown;
    careersUrl?: unknown;
  };

  const parsed: UpdateCompanyInput = {};
  let hasField = false;

  if (record.name !== undefined) {
    if (typeof record.name !== "string") {
      return null;
    }

    parsed.name = record.name;
    hasField = true;
  }

  const websiteUrl = parseOptionalUrlField(record.websiteUrl);
  if (websiteUrl === "invalid") {
    return null;
  }
  if (websiteUrl !== undefined) {
    parsed.websiteUrl = websiteUrl;
    hasField = true;
  }

  const careersUrl = parseOptionalUrlField(record.careersUrl);
  if (careersUrl === "invalid") {
    return null;
  }
  if (careersUrl !== undefined) {
    parsed.careersUrl = careersUrl;
    hasField = true;
  }

  if (!hasField) {
    return "empty";
  }

  return parsed;
}

function parseOptionalUrlField(value: unknown): string | null | undefined | "invalid" {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    return "invalid";
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseBulkImportRow(value: unknown): BulkImportCompanyRow | null {
  if (value === null || typeof value !== "object") {
    return null;
  }

  const record = value as {
    name?: unknown;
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

  const row: BulkImportCompanyRow = { name };

  const websiteUrl = parseOptionalUrlField(record.websiteUrl);
  if (websiteUrl === "invalid") {
    return null;
  }
  if (websiteUrl !== undefined) {
    row.websiteUrl = websiteUrl;
  }

  const careersUrl = parseOptionalUrlField(record.careersUrl);
  if (careersUrl === "invalid") {
    return null;
  }
  if (careersUrl !== undefined) {
    row.careersUrl = careersUrl;
  }

  return row;
}

function parseBulkImportBody(body: unknown): BulkImportCompanyRow[] | "invalid" | "too_many" {
  if (body === null || typeof body !== "object") {
    return "invalid";
  }

  const record = body as { rows?: unknown };
  if (!Array.isArray(record.rows) || record.rows.length === 0) {
    return "invalid";
  }

  if (record.rows.length > BULK_IMPORT_MAX_ROWS) {
    return "too_many";
  }

  const rows: BulkImportCompanyRow[] = [];

  for (const row of record.rows) {
    const parsed = parseBulkImportRow(row);
    if (parsed === null) {
      return "invalid";
    }

    rows.push(parsed);
  }

  return rows;
}

function respondToCompanyError(
  error: unknown,
  res: import("express").Response,
  routeLabel: string,
): void {
  if (error instanceof CompanyError) {
    if (error.code === "INVALID_INPUT") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }

    if (error.code === "DUPLICATE_SLUG") {
      res.status(409).json({ error: error.message });
      return;
    }
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

function parseCompanyListScope(value: unknown): CompanyListScope | "invalid" {
  if (value === undefined) {
    return "searchable";
  }

  if (typeof value !== "string") {
    return "invalid";
  }

  const normalized = value.trim().toLowerCase();
  if (normalized.length === 0 || normalized === "searchable") {
    return "searchable";
  }

  if (normalized === "all") {
    return "all";
  }

  return "invalid";
}

async function authorizeAdminRequest(req: import("express").Request, res: import("express").Response): Promise<boolean> {
  let authorized = false;

  await requireAdmin(req, res, () => {
    authorized = true;
  });

  return authorized;
}

companiesRouter.get("/", async (req, res) => {
  const scope = parseCompanyListScope(req.query.scope);

  if (scope === "invalid") {
    res.status(400).json({ error: 'Invalid scope. Expected "searchable" or "all".' });
    return;
  }

  if (scope === "all") {
    const authorized = await authorizeAdminRequest(req, res);
    if (!authorized) {
      return;
    }
  }

  try {
    const companies = await companyService.listCompanies({ scope });
    res.status(200).json({ companies });
  } catch (error) {
    console.error("GET /companies failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

companiesRouter.post("/bulk-import", requireAdmin, async (req, res) => {
  const parsed = parseBulkImportBody(req.body);

  if (parsed === "invalid") {
    res.status(400).json({
      error: 'Request body must include a non-empty "rows" array of company objects with a non-empty "name" string',
    });
    return;
  }

  if (parsed === "too_many") {
    res.status(400).json({
      error: `Bulk import supports at most ${BULK_IMPORT_MAX_ROWS} rows per request`,
    });
    return;
  }

  try {
    const result = await companyService.bulkImportCompanies(parsed);
    res.status(200).json(result);
  } catch (error) {
    console.error("POST /companies/bulk-import failed:", error);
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
    respondToCompanyError(error, res, "POST /companies");
  }
});

companiesRouter.patch("/:companyId", requireAdmin, async (req, res) => {
  const { companyId } = req.params;
  const body = parseUpdateCompanyBody(req.body);

  if (body === null) {
    res.status(400).json({
      error:
        'Request body must include at least one of "name" (string), "websiteUrl" (string or null), or "careersUrl" (string or null)',
    });
    return;
  }

  if (body === "empty") {
    res.status(400).json({
      error:
        'Request body must include at least one of "name", "websiteUrl", or "careersUrl"',
    });
    return;
  }

  try {
    const company = await companyService.updateCompany(companyId, body);
    res.status(200).json({ company });
  } catch (error) {
    respondToCompanyError(error, res, `PATCH /companies/${companyId}`);
  }
});

companiesRouter.use("/:companyId/sources", companySourcesRouter);
companiesRouter.use("/:companyId/source-discoveries", sourceDiscoveriesRouter);

export { companiesRouter };
