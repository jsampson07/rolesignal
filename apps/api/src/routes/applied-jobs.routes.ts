import { Router } from "express";

import { requireAuth } from "../middleware/auth.middleware.js";
import { AppliedJobsError } from "../services/applied-jobs.errors.js";
import { appliedJobsService } from "../services/applied-jobs.service.js";

const appliedJobsRouter = Router();

appliedJobsRouter.use(requireAuth);

function parseMarkAppliedBody(body: unknown): { jobId: string } | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as { jobId?: unknown };
  if (typeof record.jobId !== "string") {
    return null;
  }

  return { jobId: record.jobId };
}

appliedJobsRouter.post("/", async (req, res) => {
  const parsed = parseMarkAppliedBody(req.body);
  if (parsed === null) {
    res.status(400).json({ error: 'Request body must include a "jobId" string' });
    return;
  }

  try {
    const result = await appliedJobsService.markJobApplied(req.userId!, parsed.jobId);
    res.status(201).json({
      jobId: result.jobId,
      appliedAt: result.appliedAt,
    });
  } catch (error) {
    if (error instanceof AppliedJobsError) {
      if (error.code === "INVALID_INPUT") {
        res.status(400).json({ error: error.message });
        return;
      }

      if (error.code === "JOB_NOT_FOUND") {
        res.status(404).json({ error: error.message });
        return;
      }
    }

    console.error("POST /applied-jobs failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { appliedJobsRouter };
