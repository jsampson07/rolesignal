import { Router } from "express";

import { jobService } from "../services/job.service.js";

const jobsRouter = Router();

jobsRouter.get("/", async (_req, res) => {
  try {
    const jobs = await jobService.listJobs();
    res.status(200).json({ jobs });
  } catch (error) {
    console.error("GET /jobs failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { jobsRouter };
