# RoleSignal Roadmap

## Current status

RoleSignal is **local/dev/demo-ready**, not production-deployed or multi-tenant. The repo runs end-to-end on Docker Compose with seeded data, live ATS ingestion, deterministic search, authenticated per-user saved searches with run tracking and editing, admin-gated ingestion management, and a basic web UI.

See [README.md](../README.md) for setup and [docs/DEMO.md](DEMO.md) for a practical walkthrough.

### Completed milestones

- **Phase 0 — Local foundation:** Monorepo, Docker Postgres/Redis, API, web, worker, health check, docs.
- **Phase 1 — Seeded jobs and search:** Prisma schema, seed companies/jobs, `GET /jobs`, `GET /search`, deterministic ranking with explanations, search UI with company filter and job detail drawer.
- **Phase 2 — Company sources and ATS ingestion:** `company_sources`, `raw_job_posts`, `ingestion_runs`, connector errors; **Greenhouse, Lever, and Ashby** connectors; manual sync, async enqueue, opt-in scheduled sync; ingestion admin UI at `/admin/ingestion`.
- **Phase 3 — Job lifecycle tracking:** `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, conservative closure/reopening across syncs.
- **Experience requirements:** Extraction during ingestion; experience-aware entry/new-grad scoring; badges and drawer display in search UI.
- **Phase 4 — Saved searches (core):** Per-user CRUD, apply vs check-for-new-matches UX, persisted `SavedSearchRun` / `SavedSearchMatch`, new-match badges via `newMatchJobIds`, inline edit with criteria freshness indicator.
- **Auth foundation:** `User` model, register/login/logout, JWT httpOnly cookie sessions, `GET /auth/me`, frontend `AuthContext` and nav auth state.
- **Per-user saved searches:** All `/saved-searches*` routes require auth; cross-user access returns `404`; responses omit `userId`.
- **Saved-search editing:** Edit name, role query, and target companies; stale check status suppressed after criteria edits until next check.
- **Saved-search display test stabilization:** Date-sensitive saved-search display tests stabilized.
- **Admin ingestion auth gate:** `ADMIN_EMAILS` allowlist; `isAdmin` on auth responses; admin middleware on ingestion and source-management routes; `/admin/ingestion` and nav gated; `GET /companies` remains public.

### Current MVP capabilities

| Area | Shipped |
| --- | --- |
| Search | Public search; role-family/seniority intent; company slug filter; experience alignment; compact result cards; match explanations |
| Auth | Register/login/logout; httpOnly cookie sessions; `GET /auth/me`; frontend auth state |
| Saved searches | Per-user save/apply/check/delete/edit; persisted runs; new-match badges; criteria freshness after edits |
| Ingestion | Greenhouse, Lever, Ashby; raw storage; idempotent upserts; lifecycle; run logging |
| Admin | `ADMIN_EMAILS` allowlist; `/admin/ingestion` for company/source CRUD, register sources, enqueue sync, run history |
| Worker | BullMQ async ingestion; opt-in scheduled sync for enabled sources |

### Not implemented yet

- Alerts, notifications, or email for new matches
- Scheduled saved-search evaluation (worker/cron)
- Check quotas, rate limits, or subscriptions
- Dedicated check-summary API (UI infers status from `GET /saved-searches/:id/runs`)
- Production deployment (hosted API/web/DB)
- Database-stored admin roles, RBAC, or admin-management UI
- Full-text / fuzzy search (Phase 5)

---

## Recommended next work

Reasonable near-term branches (not committed to order):

- **`feat/mvp-demo-polish`** — Final local demo polish (copy, empty states, screenshots).
- **`feat/search-explanation-cleanup`** — Search explanation and signal-quality refinements.
- **`feat/saved-search-ui-polish`** — User-facing saved-search UX polish beyond current edit/check flow.
- **`feat/deployment-hardening`** — Production-oriented config, hosting, and operational basics.

## Later branches (ordered)

1. **`feat/saved-search-check-summary-api`** — Dedicated endpoint for latest check status instead of listing full run history.
2. **`feat/scheduled-saved-search-checks`** — Background evaluation of saved searches (no subscriptions implied).
3. **`feat/in-app-alerts-for-new-matches`** — In-app notification surface for new matches.
4. **`feat/richer-admin-controls`** — Expanded admin tooling beyond current allowlist gate (still not full RBAC unless explicitly scoped).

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

Features: Company sources, raw job storage, ingestion runs, Greenhouse/Lever/Ashby connectors, manual and async ingestion, ingestion admin UI with admin auth gate.

### Phase 3: Job Lifecycle Tracking

**Status:** Complete.

Goal: Track when jobs are new, active, closed, or reposted.

Features: Lifecycle timestamps, `missingRunCount`, closure after repeated sync misses, reopen detection.

### Phase 4: Saved Searches and Alerts

**Status:** Core complete; alerts deferred.

Goal: Let users save role searches and see newly matched jobs.

| Feature | Status |
| --- | --- |
| Per-user `saved_searches` CRUD | Done |
| Persisted runs and match rows | Done |
| New-match UI (`newMatchJobIds`, badges) | Done |
| Saved-search edit and criteria freshness | Done |
| Auth-required ownership | Done |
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
