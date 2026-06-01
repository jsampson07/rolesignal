import { Router } from "express";

import { companyService } from "../services/company.service.js";

const companiesRouter = Router();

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
