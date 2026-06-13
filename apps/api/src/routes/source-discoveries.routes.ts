import { Router, type Response } from "express";

import { requireAdmin } from "../middleware/admin.middleware.js";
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

const sourceDiscoveriesRouter = Router({ mergeParams: true });

sourceDiscoveriesRouter.use(requireAdmin);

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

export { sourceDiscoveriesRouter };
