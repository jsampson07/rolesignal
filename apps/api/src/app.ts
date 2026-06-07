import express from "express";

import { companiesRouter } from "./routes/companies.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { ingestionRouter } from "./routes/ingestion.routes.js";
import { jobsRouter } from "./routes/jobs.routes.js";
import { savedSearchesRouter } from "./routes/saved-searches.routes.js";
import { searchRouter } from "./routes/search.routes.js";

export const createApp = () => {
  const app = express();

  app.use(express.json());
  app.use(healthRouter);
  app.use(searchRouter);
  app.use("/saved-searches", savedSearchesRouter);
  app.use("/companies", companiesRouter);
  app.use("/ingestion", ingestionRouter);
  app.use("/jobs", jobsRouter);

  return app;
};
