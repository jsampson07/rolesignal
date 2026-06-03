import { Router } from "express";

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
        error.code === "UNSUPPORTED_PROVIDER"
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

export { companySourcesRouter };
