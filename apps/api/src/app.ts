import cookieParser from "cookie-parser";
import express from "express";

import { appliedJobsRouter } from "./routes/applied-jobs.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { companiesRouter } from "./routes/companies.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { ingestionRouter } from "./routes/ingestion.routes.js";
import { jobsRouter } from "./routes/jobs.routes.js";
import { savedSearchesRouter } from "./routes/saved-searches.routes.js";
import { searchRouter } from "./routes/search.routes.js";
import { sourceDiscoveriesBatchRouter } from "./routes/source-discoveries-batch.routes.js";

export const createApp = () => {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());
  app.use(healthRouter);
  app.use("/auth", authRouter);
  app.use(searchRouter);
  app.use("/applied-jobs", appliedJobsRouter);
  app.use("/saved-searches", savedSearchesRouter);
  app.use("/companies", companiesRouter);
  app.use("/ingestion", ingestionRouter);
  app.use("/source-discoveries", sourceDiscoveriesBatchRouter);
  app.use("/jobs", jobsRouter);

  return app;
};
