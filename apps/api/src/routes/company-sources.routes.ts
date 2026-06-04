import { Router, type Response } from "express";

import {
  companySourceManagementService,
  parseUpdateCompanySourceBody,
} from "../services/company-source-management.service.js";
import { CompanySourceManagementError } from "../services/company-source-management.errors.js";
import { companySourceRegistrationService } from "../services/company-source-registration.service.js";
import { CompanySourceRegistrationError } from "../services/company-source-registration.errors.js";

function parseRegisterBody(body: unknown): { input: string } | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const value = (body as { input?: unknown }).input;
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  return { input: trimmed };
}

function respondToManagementError(
  error: unknown,
  res: Response,
  routeLabel: string,
): void {
  if (error instanceof CompanySourceManagementError) {
    if (error.code === "COMPANY_NOT_FOUND" || error.code === "COMPANY_SOURCE_NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }

    if (error.code === "INVALID_UPDATE_BODY") {
      res.status(400).json({ error: error.message });
      return;
    }
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

const companySourcesRouter = Router({ mergeParams: true });

companySourcesRouter.post<{ companyId: string }>("/register", async (req, res) => {
  const { companyId } = req.params;
  const body = parseRegisterBody(req.body);

  if (body === null) {
    res.status(400).json({ error: 'Request body must include a non-empty "input" string' });
    return;
  }

  try {
    const result = await companySourceRegistrationService.registerGreenhouseSource({
      companyId,
      input: body.input,
    });
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof CompanySourceRegistrationError) {
      if (error.code === "COMPANY_NOT_FOUND") {
        res.status(404).json({ error: error.message });
        return;
      }

      if (
        error.code === "INVALID_SOURCE_INPUT" ||
        error.code === "UNSUPPORTED_PROVIDER" ||
        error.code === "SOURCE_VERIFICATION_FAILED"
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
    }

    console.error(
      `POST /companies/${companyId}/sources/register failed:`,
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
});

companySourcesRouter.get<{ companyId: string }>("/", async (req, res) => {
  const { companyId } = req.params;

  try {
    const sources = await companySourceManagementService.listCompanySources(companyId);
    res.status(200).json({ sources });
  } catch (error) {
    respondToManagementError(error, res, `GET /companies/${companyId}/sources`);
  }
});

companySourcesRouter.get<{ companyId: string; sourceId: string }>(
  "/:sourceId",
  async (req, res) => {
    const { companyId, sourceId } = req.params;

    try {
      const source = await companySourceManagementService.getCompanySource(
        companyId,
        sourceId,
      );
      res.status(200).json(source);
    } catch (error) {
      respondToManagementError(
        error,
        res,
        `GET /companies/${companyId}/sources/${sourceId}`,
      );
    }
  },
);

companySourcesRouter.patch<{ companyId: string; sourceId: string }>(
  "/:sourceId",
  async (req, res) => {
    const { companyId, sourceId } = req.params;
    const body = parseUpdateCompanySourceBody(req.body);

    if (body === null) {
      res.status(400).json({
        error:
          'Request body must include at least one of "enabled" (boolean) or "displayName" (string or null)',
      });
      return;
    }

    try {
      const source = await companySourceManagementService.updateCompanySource(
        companyId,
        sourceId,
        body,
      );
      res.status(200).json(source);
    } catch (error) {
      respondToManagementError(
        error,
        res,
        `PATCH /companies/${companyId}/sources/${sourceId}`,
      );
    }
  },
);

export { companySourcesRouter };
