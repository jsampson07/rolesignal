import { Router } from "express";

import { companyService } from "../services/company.service.js";
import { companySourcesRouter } from "./company-sources.routes.js";

const companiesRouter = Router();

companiesRouter.use("/:companyId/sources", companySourcesRouter);

companiesRouter.get("/", async (_req, res) => {
  try {
    const companies = await companyService.listCompanies();
    res.status(200).json({ companies });
  } catch (error) {
    console.error("GET /companies failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { companiesRouter };
