# RoleSignal Roadmap

## Current status

RoleSignal is **local/dev/demo-ready** and **portfolio/interview-ready**, not production-deployed or multi-tenant. The repo runs end-to-end on Docker Compose with seeded data, live ATS ingestion, deterministic explainable search, authenticated per-user saved searches with run tracking and in-app alert state, applied-job exclusion from search, admin-gated ingestion management, source health overview, and internal evaluation tooling.

Latest local corpus snapshot (regenerate with the CLIs below): **~7.6k open jobs**, **~70+ company sources**, hybrid seed + ingested data. Search quality and latency claims should always cite the corpus size and report timestamp.

See [README.md](../README.md) for setup and latest local numbers, [docs/DEMO.md](DEMO.md) for a practical walkthrough, and [docs/ARCHITECTURE.md](ARCHITECTURE.md) for system layout.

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
- **Applied jobs:** `POST /applied-jobs` + `UserJobApplication`; search UI return prompt; authenticated search excludes applied job IDs.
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
- **Documentation sync:** README, architecture, demo, spec, ingestion design, roadmap, and agent guidance updated to match the shipped codebase (including applied jobs and current local metrics).

### Current MVP capabilities

| Area | Shipped |
| --- | --- |
| Search | Public paginated search; role-family/seniority/specialization intent; company slug filter; experience alignment; match tiers and categories; Direct/Related/Broader grouping; fallback messaging; job detail drawer explanations |
| Search performance | Postgres candidate generation on default paginated search; full-corpus path for saved searches and `mode: "all"` |
| Evaluation | Search audit harness, labeled benchmark, search perf benchmark, ingestion metrics report |
| Auth | Register/login/logout; httpOnly cookie sessions; `GET /auth/me`; frontend auth state |
| Applied jobs | Mark-as-applied API; return prompt in search UI; exclude applied jobs from authenticated search |
| Saved searches | Per-user save/apply/check/delete/edit; persisted runs; new-match badges; criteria freshness; in-app alert bell |
| Ingestion | Greenhouse, Lever, Ashby; raw storage; idempotent upserts; lifecycle; run logging; batch enqueue |
| Admin | `ADMIN_EMAILS` allowlist; `/admin/ingestion` for companies, sources, discovery, bulk convert, source health, enqueue sync, run history |
| Worker | BullMQ async ingestion + source-discovery batch; opt-in scheduled ingestion; opt-in scheduled saved-search checks |

### Not implemented yet

- Production deployment (hosted API/web/DB/Redis)
- Email or push notification alerts
- Applied-job list / unmark / management UI (mark + search exclusion only today)
- Check quotas, rate limits, or subscriptions
- Dedicated check-summary API (UI infers status from `GET /saved-searches/:id/runs`)
- Database-stored admin roles, full RBAC, or admin-management UI
- Cross-source job deduplication
- Embeddings, LLM ranking, semantic search, or hybrid search
- PostgreSQL full-text / `pg_trgm` fuzzy search (Phase 5 stretch)
- Saved-search workflow redesign (current flow works; larger UX pass deferred)

---

## How to measure progress (interview / resume evidence)

Every recommended branch below should produce a **before → after** (or coverage) artifact you can cite. Prefer regenerating reports rather than hand-waving.

| Measurement | Command | What “better” looks like |
| --- | --- | --- |
| **Live relevance** | `pnpm --filter @rolesignal/api search:audit -- --mode=live` | Higher labeled coverage (today **12/16** queries); higher live P@10 / MRR with caveats for unlabeled top-K titles |
| **Fixture relevance** | `pnpm --filter @rolesignal/api search:audit` | Stable or improved fixture P@10 / MRR (controlled corpus; latest local: **P@10 0.44, MRR 1.00**) |
| **Search latency** | `pnpm --filter @rolesignal/api search:perf -- --iterations=3 --warmup` | Lower p50/p95 on the **same corpus size**; always cite open-job count (latest local: **~7.6k jobs**, p50 **~3.7s**, p95 **~5.8s**) |
| **Ingestion health** | `pnpm --filter @rolesignal/api ingestion:report` | Higher recent success rate; fewer needs-attention sources; stable open-job / lifecycle aggregates |
| **Regression safety** | `pnpm --filter @rolesignal/api test` (+ web/worker) | No meaningful test drop; cite total counts in README after each major branch |
| **Product UX** | [docs/DEMO.md](DEMO.md) checklist | Demo script still works; new user-facing step has an explicit talk track |

**Reporting hygiene:** Phrase numbers as **latest local benchmark/report**, include corpus size and date, note **sparse live labels**, and do not treat `.tmp/` outputs as permanent docs.

**Historical perf context (smaller corpus):** On ~2k open jobs, post–candidate-generation p50 was ~765ms and post–title-calibration p50 ~779ms. Those figures remain useful as a **smaller-corpus baseline**; current ~7.6k-job latency is a different operating point and a product priority below.

---

## Recommended next work (user-centric order)

Order favors **seeker-facing value** and **measurable portfolio stories** over infra-first work. Ship one branch at a time; capture before/after metrics in the PR or a short note.

### 1. `feat/search-live-label-coverage` — **do this next**

**Why:** Live audit metrics are still weak as product evidence because only **12/16** queries are labeled, and unlabeled top-K titles count as not relevant. Expanding labels makes every later ranking change attributable.

**User impact:** Better-trusted “this search works on real company postings” story; fewer silent false negatives in evaluation.

**Measure before → after:**

- Labeled query coverage (e.g. 12/16 → 16/16 or add more labeled queries)
- Live P@10 / MRR and unlabeled-in-top-K counts from `search:audit -- --mode=live`
- Keep fixture audit stable (no accidental fixture regressions)

### 2. `feat/search-relevance-live-corpus` — ranking fixes driven by labels

**Why:** Latest live audit still shows recoverable failure modes (e.g. generic SWE flood, experience mismatches) once labels exist to prove the fix.

**User impact:** Entry/new-grad and specialization queries feel sharper on the ingested corpus—not only on seed fixtures.

**Measure before → after:**

- Same live audit query set: P@10, MRR, FPR@10, heuristic false-positive categories
- Optional: per-query top-10 spot checks in the audit Markdown
- Fixture audit must not regress

### 3. `feat/search-perf-at-scale` — make large-corpus search feel product-ready

**Why:** Candidate generation helped at ~2k jobs; at **~7.6k** open jobs latest local p50 is **~3.7s**. Latency is now a user-visible product gap and a strong engineering narrative.

**User impact:** Interactive search feels responsive as the watched-company corpus grows.

**Measure before → after:**

- `search:perf` p50 / p95 / max and avg jobs scored per query on a **recorded open-job count**
- Segment timings (candidate count/fetch vs scoring) to show where the win came from
- Confirm saved searches / `mode: "all"` still use full corpus (correctness over speed)

### 4. `feat/applied-jobs-management` — complete the applied-job loop

**Why:** Mark-as-applied + search exclusion already ships; users still cannot list or undo applied state. Closing that loop makes the feature feel like a real product habit, not a one-way write.

**User impact:** Seekers manage “already applied” without losing control; search stays clean without permanent lock-in.

**Measure before → after:**

- API/UI capability checklist (list, unmark, still-excluded-when-applied)
- Test coverage for ownership and search exclusion
- Demo step in [DEMO.md](DEMO.md) with talk track

### 5. `feat/saved-search-check-summary-api` (+ light UX)

**Why:** Users care about “what’s new since last time,” not raw run history. A dedicated summary endpoint (and clearer UI copy) reduces friction without a full workflow redesign.

**User impact:** Faster understanding of check status and new matches.

**Measure before → after:**

- Fewer UI round-trips / simpler client logic (document endpoint contract)
- Demo timing: time-to-understand latest check
- Tests for summary edge cases (never checked, criteria stale, zero new matches)

### 6. `feat/job-taxonomy-normalization-confidence`

**Why:** Safer ranking and a prerequisite for cross-source dedup. Slightly less immediately user-visible than 1–5, but compounds quality work.

**User impact:** Fewer mis-tagged roles feeding bad rankings; cleaner future dedup.

**Measure before → after:**

- Fixture + live audit deltas on affected families
- Optional normalization confidence diagnostics / backfill stats
- Ingestion report health stays stable

### Deferred (intentional)

| Branch / theme | Why deferred |
| --- | --- |
| **Cross-source deduplication** | Needs stronger taxonomy/normalization confidence first |
| **Saved-search workflow redesign** | Current save/apply/check/alert flow is usable; larger redesign is polish, not blocking |
| **Email / push alerts** | In-app bell exists; outbound delivery is a different product surface |
| **Production readiness / deployment hardening** | Repo is intentionally local-first and portfolio-oriented for now |
| **`feat/mvp-demo-polish`** | Screenshots, copy polish, hosted demo assets — after relevance + latency evidence is stronger |
| **`feat/deployment-hardening`** | Hosting, secrets, observability — when moving beyond local demo scope |
| **`feat/scheduled-saved-search-checks` (productization)** | Worker opt-in scheduler exists; user-facing scheduling comes after check-summary UX |
| **`feat/in-app-alerts-for-new-matches` (expanded)** | Bell/acknowledge works; richer surfaces after summary + applied-job management |
| **`feat/richer-admin-controls`** | Admin allowlist + ingestion tools are enough for local/demo ops |

### Later branches (still valid, lower priority than 1–6)

1. **`feat/scheduled-saved-search-checks` (productization)** — User-visible scheduling/alerting beyond opt-in worker ticks.
2. **`feat/in-app-alerts-for-new-matches` (expanded)** — Richer notification surfaces beyond current bell/acknowledge state.
3. **`feat/richer-admin-controls`** — Expanded admin tooling beyond current allowlist gate (still not full RBAC unless explicitly scoped).
4. **`feat/mvp-demo-polish` / Phase 6** — Hosted demo, screenshots, short walkthrough video once metrics tell a clear story.

---

## Phase reference (historical)

Phases below describe the original delivery plan. Status reflects the current codebase.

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

**Status:** Core complete; email/push alerts deferred; applied-job exclusion shipped as a related seeker workflow.

Goal: Let users save role searches and see newly matched jobs.

| Feature | Status |
| --- | --- |
| Per-user `saved_searches` CRUD | Done |
| Persisted runs and match rows | Done |
| New-match UI (`newMatchJobIds`, badges) | Done |
| Saved-search edit and criteria freshness | Done |
| Auth-required ownership | Done |
| In-app alert bell and acknowledge state | Done |
| Applied jobs (mark + search exclusion) | Done |
| Applied jobs list / unmark | Deferred |
| Opt-in worker scheduled checks | Done (env-gated) |
| Email / push notifications | Deferred |
| User-facing scheduled alerting product | Deferred |

### Phase 5: Stronger Search and Ranking

**Status:** Partially complete on deterministic path; embeddings/full-text deferred. **Active gap:** live label coverage + large-corpus latency.

Goal: Improve matching quality beyond naive keyword overlap.

**Shipped on deterministic path:** Specialization alignment, match experience UX, Postgres candidate generation, audit harness, labeled benchmark, performance baseline, title calibration fixes.

**Still deferred / next:** Broader live labels, live-corpus ranking fixes, search perf at multi-thousand-job scale, PostgreSQL full-text / `pg_trgm`, richer taxonomy confidence, optional embeddings later.

### Phase 6: Deployment and Polish

**Status:** Not started.

Goal: Portfolio-ready hosted demo.

Features: Deployed frontend/API/database/Redis, screenshots, architecture diagram, demo video.
