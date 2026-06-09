import { Router, type Response } from "express";

import type { AtsProvider } from "../connectors/types.js";
import { requireAdmin } from "../middleware/admin.middleware.js";
import {
  companySourceManagementService,
  parseUpdateCompanySourceBody,
} from "../services/company-source-management.service.js";
import { CompanySourceManagementError } from "../services/company-source-management.errors.js";
import { companySourceRegistrationService } from "../services/company-source-registration.service.js";
import { CompanySourceRegistrationError } from "../services/company-source-registration.errors.js";

const SUPPORTED_REGISTRATION_PROVIDERS: ReadonlySet<AtsProvider> = new Set([
  "greenhouse",
  "lever",
  "ashby",
]);

function parseRegisterBody(
  body: unknown,
): { input: string; provider: AtsProvider } | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as { input?: unknown; provider?: unknown };
  const value = record.input;
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const providerValue = record.provider;
  if (providerValue === undefined) {
    return { input: trimmed, provider: "greenhouse" };
  }

  if (
    typeof providerValue !== "string" ||
    !SUPPORTED_REGISTRATION_PROVIDERS.has(providerValue as AtsProvider)
  ) {
    return null;
  }

  return { input: trimmed, provider: providerValue as AtsProvider };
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

companySourcesRouter.use(requireAdmin);

companySourcesRouter.post<{ companyId: string }>("/register", async (req, res) => {
  const { companyId } = req.params;
  const body = parseRegisterBody(req.body);

  if (body === null) {
    res.status(400).json({
      error:
        'Request body must include a non-empty "input" string and an optional "provider" of "greenhouse", "lever", or "ashby"',
    });
    return;
  }

  try {
    const result = await companySourceRegistrationService.registerCompanySource({
      companyId,
      input: body.input,
      provider: body.provider,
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
