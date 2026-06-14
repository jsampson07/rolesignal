import { Router, type Response } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
import { CompanySourceRegistrationError } from "../services/company-source-registration.errors.js";
import { sourceDiscoveryReviewService } from "../services/source-discovery-review.service.js";
import { SourceDiscoveryReviewError } from "../services/source-discovery-review.errors.js";
import { sourceDiscoveryService } from "../services/source-discovery.service.js";
import { SourceDiscoveryError } from "../services/source-discovery.errors.js";

function respondToSourceDiscoveryError(
  error: unknown,
  res: Response,
  routeLabel: string,
): void {
  if (error instanceof SourceDiscoveryError) {
    if (error.code === "COMPANY_NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }

    if (error.code === "MISSING_CAREERS_URL" || error.code === "CAREERS_PAGE_FETCH_FAILED") {
      res.status(400).json({ error: error.message });
      return;
    }
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

function respondToSourceDiscoveryReviewError(
  error: unknown,
  res: Response,
  routeLabel: string,
): void {
  if (error instanceof SourceDiscoveryReviewError) {
    if (error.code === "COMPANY_NOT_FOUND" || error.code === "DISCOVERY_NOT_FOUND") {
      res.status(404).json({ error: error.message });
      return;
    }

    if (error.code === "INVALID_STATUS_FILTER") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "DISCOVERY_NOT_ACTIONABLE") {
      res.status(409).json({ error: error.message });
      return;
    }
  }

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

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

const sourceDiscoveriesRouter = Router({ mergeParams: true });

sourceDiscoveriesRouter.use(requireAdmin);

sourceDiscoveriesRouter.get<{ companyId: string }>("/", async (req, res) => {
  const { companyId } = req.params;
  const status =
    typeof req.query.status === "string" ? req.query.status : undefined;

  try {
    const result = await sourceDiscoveryReviewService.listDiscoveries(companyId, {
      status,
    });
    res.status(200).json(result);
  } catch (error) {
    respondToSourceDiscoveryReviewError(
      error,
      res,
      `GET /companies/${companyId}/source-discoveries`,
    );
  }
});

sourceDiscoveriesRouter.post<{ companyId: string }>("/run", async (req, res) => {
  const { companyId } = req.params;

  try {
    const result = await sourceDiscoveryService.runDiscoveryForCompany(companyId);
    res.status(200).json(result);
  } catch (error) {
    respondToSourceDiscoveryError(
      error,
      res,
      `POST /companies/${companyId}/source-discoveries/run`,
    );
  }
});

sourceDiscoveriesRouter.post<{ companyId: string; discoveryId: string }>(
  "/:discoveryId/reject",
  async (req, res) => {
    const { companyId, discoveryId } = req.params;

    try {
      const result = await sourceDiscoveryReviewService.rejectDiscovery(
        companyId,
        discoveryId,
      );
      res.status(200).json(result);
    } catch (error) {
      respondToSourceDiscoveryReviewError(
        error,
        res,
        `POST /companies/${companyId}/source-discoveries/${discoveryId}/reject`,
      );
    }
  },
);

sourceDiscoveriesRouter.post<{ companyId: string; discoveryId: string }>(
  "/:discoveryId/convert",
  async (req, res) => {
    const { companyId, discoveryId } = req.params;

    try {
      const result = await sourceDiscoveryReviewService.convertDiscovery(
        companyId,
        discoveryId,
      );
      res.status(200).json(result);
    } catch (error) {
      respondToSourceDiscoveryReviewError(
        error,
        res,
        `POST /companies/${companyId}/source-discoveries/${discoveryId}/convert`,
      );
    }
  },
);

export { sourceDiscoveriesRouter };
