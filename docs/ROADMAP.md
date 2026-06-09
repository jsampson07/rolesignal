# RoleSignal Roadmap

## Current status

RoleSignal is **local/dev/demo-ready**, not production-deployed or multi-tenant. The repo runs end-to-end on Docker Compose with seeded data, live ATS ingestion, deterministic search, saved-search run tracking, and a basic web UI.

See [README.md](../README.md) for setup and [docs/DEMO.md](DEMO.md) for a practical walkthrough.

### Completed milestones

- **Phase 0 — Local foundation:** Monorepo, Docker Postgres/Redis, API, web, worker, health check, docs.
- **Phase 1 — Seeded jobs and search:** Prisma schema, seed companies/jobs, `GET /jobs`, `GET /search`, deterministic ranking with explanations, search UI with company filter and job detail drawer.
- **Phase 2 — Company sources and ATS ingestion:** `company_sources`, `raw_job_posts`, `ingestion_runs`, connector errors; **Greenhouse, Lever, and Ashby** connectors; manual sync, async enqueue, opt-in scheduled sync; ingestion admin UI at `/admin/ingestion`.
- **Phase 3 — Job lifecycle tracking:** `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, conservative closure/reopening across syncs.
- **Experience requirements:** Extraction during ingestion; experience-aware entry/new-grad scoring; badges and drawer display in search UI.
- **Saved searches (partial Phase 4):** Global CRUD, apply vs check-for-new-matches UX, persisted `SavedSearchRun` / `SavedSearchMatch`, new-match badges via `newMatchJobIds`.

### Current MVP capabilities

| Area | Shipped |
| --- | --- |
| Search | Role-family/seniority intent, company slug filter, experience alignment, compact result cards, match explanations |
| Saved searches | Save/apply/delete; **Check for new matches** persists runs; latest check status from run history |
| Ingestion | Greenhouse, Lever, Ashby; raw storage; idempotent upserts; lifecycle; run logging |
| Admin | `/admin/ingestion` — company/source CRUD, register sources by provider, enqueue sync, run history |
| Worker | BullMQ async ingestion; opt-in scheduled sync for enabled sources |

### Not implemented yet

- User accounts or authentication
- Per-user saved-search ownership (saved searches are global/unauthenticated today)
- Alerts, notifications, or email
- Check quotas, rate limits, or subscriptions
- Scheduled saved-search evaluation (worker/cron)
- Dedicated check-summary API (UI infers status from `GET /saved-searches/:id/runs`)
- Production deployment (hosted API/web/DB)
- Full-text / fuzzy search (Phase 5)

---

## Recommended next branch

**`feat/search-ui-polish`** — UI refinements on the search and saved-search experience after this documentation update.

## Later branches (ordered)

1. **`feat/auth-user-accounts`** — Sign-in and session model.
2. **`feat/per-user-saved-searches`** — Scoped ownership once auth exists.
3. **`feat/saved-search-check-limits`** — Quotas or rate limits on persisted checks.
4. **`feat/scheduled-saved-search-checks`** — Background evaluation of saved searches.
5. **`feat/in-app-alerts-for-new-matches`** — In-app notification surface for new matches.

## Deferred optional polish

- **`feat/saved-search-check-summary-api`** — Dedicated endpoint for latest check status instead of listing full run history.

---

## Phase reference (historical)

Phases below describe the original delivery plan. Status reflects the codebase as of `main`.

### Phase 0: Local Engineering Foundation

**Status:** Complete.

Goal: Create the project skeleton and verify that the frontend, backend, worker, PostgreSQL, and Redis can run locally.

### Phase 1: Seeded Jobs and Search

**Status:** Complete.

Goal: Build the first useful vertical slice without external ATS ingestion.

Features: Prisma schema, seed data, jobs/search endpoints, deterministic matching, explanations, search UI.

### Phase 2: Company Sources and ATS Ingestion

**Status:** Complete.

Goal: Add real external connectors and observability.

Features: Company sources, raw job storage, ingestion runs, Greenhouse/Lever/Ashby connectors, manual and async ingestion, ingestion admin UI.

### Phase 3: Job Lifecycle Tracking

**Status:** Complete.

Goal: Track when jobs are new, active, closed, or reposted.

Features: Lifecycle timestamps, `missingRunCount`, closure after repeated sync misses, reopen detection.

### Phase 4: Saved Searches and Alerts

**Status:** Partial.

Goal: Let users save role searches and see newly matched jobs.

| Feature | Status |
| --- | --- |
| `saved_searches` CRUD | Done |
| Persisted runs and match rows | Done |
| New-match UI (`newMatchJobIds`, badges) | Done |
| Alerts / in-app notifications | Deferred |
| Email notifications | Deferred |
| Scheduled saved-search checks | Deferred |

### Phase 5: Stronger Search and Ranking

**Status:** Not started.

Goal: Improve matching quality beyond deterministic rules.

Features: PostgreSQL full-text search, `pg_trgm` fuzzy matching, richer taxonomy, optional embeddings later.

### Phase 6: Deployment and Polish

**Status:** Not started.

Goal: Portfolio-ready hosted demo.

Features: Deployed frontend/API/database/Redis, screenshots, architecture diagram, demo video.
