# RoleSignal Roadmap

## Current status

**Phase 1 (seeded jobs and search):** Complete. The repo supports local setup, seeded data, REST endpoints, deterministic search with explanations, and a basic search UI. See [README.md](../README.md) for demo instructions.

**Next planned direction:** Company-targeted search and filtering (for example, limiting results to selected companies or a watchlist).

External ATS ingestion, saved searches, and other items below remain planned future work—not the immediate next slice.

## Phase 0: Local Engineering Foundation

Goal: Create the project skeleton and verify that the frontend, backend, worker, PostgreSQL, and Redis can run locally.

Acceptance criteria:

- Repo exists locally.
- Git is initialized.
- Cursor can open the repo.
- AGENTS.md exists.
- Docs folder exists.
- apps/api exists.
- apps/web exists.
- apps/worker exists.
- packages/shared exists.
- prisma exists.
- docker-compose.yml exists.
- PostgreSQL runs in Docker.
- Redis runs in Docker.
- Express API runs.
- React frontend runs.
- Worker process starts.
- GET /health works.
- Initial commit is made.

## Phase 1: Seeded Jobs and Search

**Status:** Complete.

Goal: Build the first useful vertical slice without external ATS ingestion.

Features:

- Basic Prisma schema
- Seed companies
- Seed normalized jobs
- API endpoint for jobs
- API endpoint for search
- Deterministic matching engine
- Match explanations
- Basic frontend search UI

## Phase 2: Company Sources and Greenhouse Ingestion

Goal: Add the first real external connector.

Features:

- company_sources table
- raw_job_posts table
- ingestion_runs table
- connector_errors table
- Greenhouse connector
- Manual ingestion trigger
- Worker job for ingestion
- Admin ingestion status view

## Phase 3: Job Lifecycle Tracking

Goal: Track when jobs are new, still active, closed, or possibly reposted.

Features:

- first_seen_at
- last_seen_at
- closed_at
- missing_run_count
- status
- closure rule after repeated successful sync misses

## Phase 4: Saved Searches and Alerts

Goal: Let users save role searches and see newly matched jobs.

Features:

- saved_searches
- matched_jobs
- alerts
- in-app notifications
- optional email later

## Phase 5: Stronger Search and Ranking

Goal: Improve matching quality.

Features:

- PostgreSQL full-text search
- pg_trgm fuzzy matching
- richer role taxonomy
- better seniority detection
- optional embeddings later

## Phase 6: Deployment and Polish

Goal: Make the project portfolio-ready.

Features:

- deployed frontend
- deployed API
- deployed database
- deployed Redis
- README screenshots
- architecture diagram
- demo video
- resume bullet points
