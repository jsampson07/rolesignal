# RoleSignal Roadmap

## Current status

RoleSignal is **local/dev/demo-ready** and **portfolio/interview-ready**, not production-deployed or multi-tenant. The repo runs end-to-end on Docker Compose with seeded data, live ATS ingestion, deterministic explainable search, authenticated per-user saved searches with run tracking and in-app alert state, admin-gated ingestion management, source health overview, and internal evaluation tooling.

See [README.md](../README.md) for setup, [docs/DEMO.md](DEMO.md) for a practical walkthrough, and [docs/ARCHITECTURE.md](ARCHITECTURE.md) for system layout.

### Completed milestones

- **Phase 0 — Local foundation:** Monorepo, Docker Postgres/Redis, API, web, worker, health check, docs.
- **Phase 1 — Seeded jobs and search:** Prisma schema, seed companies/jobs, `GET /jobs`, `GET /search`, deterministic ranking with explanations, search UI with company filter and job detail drawer.
- **Phase 2 — Company sources and ATS ingestion:** `company_sources`, `raw_job_posts`, `ingestion_runs`, connector errors; **Greenhouse, Lever, and Ashby** connectors; manual sync, async enqueue, opt-in scheduled sync; ingestion admin UI at `/admin/ingestion`.
- **Phase 3 — Job lifecycle tracking:** `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, conservative closure/reopening across syncs.
- **Experience requirements:** Extraction during ingestion; experience-aware entry/new-grad scoring; badges and drawer display in search UI.
- **Phase 4 — Saved searches (core):** Per-user CRUD, apply vs check-for-new-matches UX, persisted `SavedSearchRun` / `SavedSearchMatch`, new-match badges via `newMatchJobIds`, inline edit with criteria freshness indicator.
- **Saved-search alert polish:** In-app notification bell, unseen new-match state, acknowledge/view flows.
- **Auth foundation:** `User` model, register/login/logout, JWT httpOnly cookie sessions, `GET /auth/me`, frontend `AuthContext` and nav auth state.
- **Per-user saved searches:** All `/saved-searches*` routes require auth; cross-user access returns `404`; responses omit `userId`.
- **Admin ingestion auth gate:** `ADMIN_EMAILS` allowlist; `isAdmin` on auth responses; admin middleware on ingestion and source-management routes; `/admin/ingestion` and nav gated; `GET /companies` remains public for search.
- **Source discovery and bulk conversion:** Per-company discovery runs, review/reject/convert, batch discovery, actionable queue, bulk convert.
- **Company bulk import:** `POST /companies/bulk-import` for admin onboarding.
- **Admin source health overview:** `GET /ingestion/source-health` with provider rollups, needs-attention filtering, open-job counts, recent connector-error counts, and investigate flow in the admin UI.
- **Ingestion metrics reporting:** `pnpm --filter @rolesignal/api ingestion:report` internal CLI.
- **Search relevance audit harness:** `pnpm --filter @rolesignal/api search:audit` with fixture and live modes, labeled relevance benchmark.
- **Benchmark-driven ranking improvements:** Iterative fixes informed by audit harness and labeled queries.
- **Search match experience:** Match tiers (Strong / Good / Possible / Low-confidence), Direct / Related / Broader grouping, explicit fallback messaging, clearer job detail drawer explanations.
- **Search performance baseline:** `pnpm --filter @rolesignal/api search:perf` internal CLI.
- **Postgres candidate generation:** Tiered Postgres filters for **default paginated search only**; saved searches and `pagination.mode: "all"` preserve full-corpus correctness.
- **Specialization title calibration:** Backend/frontend/fullstack ranking fixes that preserved recent search performance while correcting false-positive ranking defects.
- **Documentation refresh (`docs/project-documentation-refresh`):** Updated README, architecture, demo, spec, ingestion design, roadmap, and agent guidance to reflect the current codebase.

### Current MVP capabilities

| Area | Shipped |
| --- | --- |
| Search | Public paginated search; role-family/seniority/specialization intent; company slug filter; experience alignment; match tiers and categories; Direct/Related/Broader grouping; fallback messaging; job detail drawer explanations |
| Search performance | Postgres candidate generation on default paginated search; full-corpus path for saved searches and `mode: "all"` |
| Evaluation | Search audit harness, labeled benchmark, search perf benchmark, ingestion metrics report |
| Auth | Register/login/logout; httpOnly cookie sessions; `GET /auth/me`; frontend auth state |
| Saved searches | Per-user save/apply/check/delete/edit; persisted runs; new-match badges; criteria freshness; in-app alert bell |
| Ingestion | Greenhouse, Lever, Ashby; raw storage; idempotent upserts; lifecycle; run logging; batch enqueue |
| Admin | `ADMIN_EMAILS` allowlist; `/admin/ingestion` for companies, sources, discovery, bulk convert, source health, enqueue sync, run history |
| Worker | BullMQ async ingestion; opt-in scheduled ingestion; opt-in scheduled saved-search checks |

### Not implemented yet

- Production deployment (hosted API/web/DB/Redis)
- Email or push notification alerts
- Check quotas, rate limits, or subscriptions
- Dedicated check-summary API (UI infers status from `GET /saved-searches/:id/runs`)
- Database-stored admin roles, full RBAC, or admin-management UI
- Cross-source job deduplication
- Embeddings, LLM ranking, semantic search, or hybrid search
- PostgreSQL full-text / `pg_trgm` fuzzy search (Phase 5 stretch)
- Saved-search workflow redesign (current flow works; larger UX pass deferred)

---

## Recommended next work

The documentation refresh branch does **not** change application behavior. The next likely **technical** branches are:

1. **`feat/search-live-label-coverage`** — Expand sparse live relevance labels so live audit metrics are more representative.
2. **`feat/job-taxonomy-normalization-confidence`** — Improve taxonomy/normalization confidence to support safer ranking and future deduplication work.

### Deferred (intentional)

| Branch / theme | Why deferred |
| --- | --- |
| **Cross-source deduplication** | Needs stronger taxonomy/normalization confidence first |
| **Saved-search workflow redesign** | Current save/apply/check/alert flow is usable; larger redesign is polish, not blocking |
| **Production readiness / deployment hardening** | Repo is intentionally local-first and portfolio-oriented for now |
| **`feat/mvp-demo-polish`** | Screenshots, copy polish, hosted demo assets — after core search-label work |
| **`feat/deployment-hardening`** | Hosting, secrets, observability — when moving beyond local demo scope |

### Later branches (ordered)

1. **`feat/saved-search-check-summary-api`** — Dedicated endpoint for latest check status instead of listing full run history.
2. **`feat/scheduled-saved-search-checks` (productization)** — User-visible scheduling/alerting beyond opt-in worker ticks.
3. **`feat/in-app-alerts-for-new-matches` (expanded)** — Richer notification surfaces beyond current bell/acknowledge state.
4. **`feat/richer-admin-controls`** — Expanded admin tooling beyond current allowlist gate (still not full RBAC unless explicitly scoped).

---

## Phase reference (historical)

Phases below describe the original delivery plan. Status reflects the codebase as of `main` after the documentation refresh.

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

Features: Company sources, raw job storage, ingestion runs, Greenhouse/Lever/Ashby connectors, manual and async ingestion, ingestion admin UI with admin auth gate, source discovery, bulk conversion, source health, ingestion metrics reporting.

### Phase 3: Job Lifecycle Tracking

**Status:** Complete.

Goal: Track when jobs are new, active, closed, or reposted.

Features: Lifecycle timestamps, `missingRunCount`, closure after repeated sync misses, reopen detection.

### Phase 4: Saved Searches and Alerts

**Status:** Core complete; email/push alerts deferred.

Goal: Let users save role searches and see newly matched jobs.

| Feature | Status |
| --- | --- |
| Per-user `saved_searches` CRUD | Done |
| Persisted runs and match rows | Done |
| New-match UI (`newMatchJobIds`, badges) | Done |
| Saved-search edit and criteria freshness | Done |
| Auth-required ownership | Done |
| In-app alert bell and acknowledge state | Done |
| Opt-in worker scheduled checks | Done (env-gated) |
| Email / push notifications | Deferred |
| User-facing scheduled alerting product | Deferred |

### Phase 5: Stronger Search and Ranking

**Status:** Partially complete on deterministic path; embeddings/full-text deferred.

Goal: Improve matching quality beyond naive keyword overlap.

**Shipped on deterministic path:** Specialization alignment, match experience UX, Postgres candidate generation, audit harness, labeled benchmark, performance baseline, title calibration fixes.

**Still deferred:** PostgreSQL full-text search, `pg_trgm` fuzzy matching, richer taxonomy confidence, optional embeddings later.

### Phase 6: Deployment and Polish

**Status:** Not started.

Goal: Portfolio-ready hosted demo.

Features: Deployed frontend/API/database/Redis, screenshots, architecture diagram, demo video.
