# RoleSignal

RoleSignal is a company-targeted job intelligence platform and explainable role-matching engine. It helps job seekers find relevant roles at target companies even when career pages use inconsistent titles, weak filters, and awkward ATS search.

The repo is a TypeScript monorepo with a React frontend, Express API, PostgreSQL database, BullMQ worker, and a **deterministic** search engine that ranks jobs against role intent—including backend, frontend, and fullstack specialization—and explains each result. Ranking is rule-based, not embeddings or LLM-based.

RoleSignal is **local/dev/demo-ready** and **portfolio/interview-ready**. It is **not production-deployed** yet. See [docs/ROADMAP.md](docs/ROADMAP.md) for completed milestones, deferred work, and planned branches.

## Current capabilities

- **Explainable search** — Public company-targeted search with role-family, seniority, and specialization intent; experience-aware entry/new-grad matching; match tiers (Strong / Good / Possible / Low-confidence); Direct / Related / Broader result grouping; explicit fallback messaging; job detail drawer with human-readable explanations.
- **Postgres candidate generation** — Tiered Postgres filters accelerate **default paginated search**. Saved searches and `pagination.mode: "all"` still use the full open-job corpus for correctness.
- **Auth and user accounts** — Register, login, logout, and `GET /auth/me` with JWT-backed httpOnly cookie sessions (`rolesignal_session`).
- **Per-user saved searches** — Save, apply, check, edit, and delete owned searches; persisted `SavedSearchRun` / `SavedSearchMatch` rows; **New match** badges; criteria freshness (**Updated since last check**); in-app notification bell with acknowledge state.
- **Applied jobs** — After opening an external posting, signed-in users can mark a job as applied (`POST /applied-jobs`); subsequent authenticated search excludes those jobs so they do not keep resurfacing.
- **ATS ingestion** — **Greenhouse, Lever, and Ashby** connectors fetch live postings, store raw payloads, normalize jobs, upsert idempotently, and record ingestion runs with connector errors.
- **Job lifecycle tracking** — `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, conservative closure, and reopen detection.
- **Admin ingestion operations** — `/admin/ingestion` (admin only): company/source management, source discovery and bulk conversion, batch ingestion, source health overview, enqueue sync, run history.
- **Background worker** — BullMQ consumers for async ingestion and source-discovery batch jobs; opt-in scheduled ingestion and opt-in scheduled saved-search checks.
- **Internal evaluation tooling** — Search relevance audit, labeled benchmark, search performance benchmark, and ingestion metrics report CLIs.

## Measurable engineering highlights

These are **latest local benchmark/report** figures from internal engineering artifacts—not production SLA claims. Regenerate with the CLIs in [Internal engineering reports](#internal-engineering-reports). Always cite corpus size when comparing latency or live relevance.

| Area | Latest local result | Notes |
| --- | --- | --- |
| **Corpus snapshot** | ~7,618 open jobs; ~73 sources / ~144 companies (`ingestion:report`) | Hybrid seed + ingested ATS data; grows as sources sync |
| **Search perf (current corpus, candidate generation)** | p50 ~3.7s, p95 ~5.8s, max ~6.2s; 131,025 jobs scored across 48 timed executions | Live `search:perf` on **7,618** open jobs / 16 audit queries / 3 iterations + warmup |
| **Search perf (historical ~2k corpus, after candidate generation)** | p50 ~765ms, p95 ~1.2s, max ~1.5s; 35,211 jobs scored | Prior local baseline on ~2,048 open jobs—useful smaller-corpus reference, not current latency |
| **Search perf (historical ~2k corpus, pre candidate generation)** | p50 1.1s, p95 1.8s, max 2.3s; 104,448 jobs scored across 48 timed executions | Same smaller-corpus era; avg jobs scored/query ~2,176 before filters |
| **Search perf (historical ~2k corpus, post title calibration)** | p50 ~779ms, p95 ~1234ms, max ~1385ms | Relevance/ranking fix on smaller corpus; **no material latency regression** vs post-candidate-gen baseline then |
| **Fixture audit** | P@10 0.44, MRR 1.00 | Controlled fixture/evaluation corpus—not live production quality |
| **Live audit** | P@10 0.30, MRR 0.62 | **Sparse live labels** (12/16 queries labeled); unlabeled top-K titles count as not relevant in metrics |
| **Title calibration examples** | Fullstack: generic SWE demoted; staff fullstack promoted. Frontend: unrelated DevOps demoted; true frontend roles promoted | Ranking correctness fixes; not a performance feature |
| **Tests (latest local validation)** | API 1078, web 244, worker 35 (**1357 total**) | Over **1,300 tests** across the monorepo |

**Important scope notes:**

- Candidate generation applies to **default paginated search only**. Saved-search checks use full-corpus search for correctness—not the faster candidate path.
- Title calibration fixed ranking defects while preserving then-current search performance. It did **not** improve latency.
- Current multi-thousand-job latency is a known product gap; see [docs/ROADMAP.md](docs/ROADMAP.md) (`feat/search-perf-at-scale`).
- Live audit metrics reflect **label sparsity** on the current ingested corpus; treat them as internal regression signals, not final product-quality scores.

## Tech stack

- **Frontend:** React, TypeScript, Vite, React Router, CSS
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL, Prisma
- **Queue / worker:** Redis, BullMQ
- **Testing:** Vitest, Supertest, React Testing Library (over 1,300 tests across API, worker, and web)
- **Local infrastructure:** Docker Compose (PostgreSQL and Redis)

## Prerequisites

- Node.js (LTS recommended)
- [pnpm](https://pnpm.io/) 9.x (see `packageManager` in `package.json`)
- Docker and Docker Compose

## Local setup

From the repository root:

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

The seed script loads **8 fictional companies** and **35 hand-authored open jobs** designed to exercise entry-level, backend/platform, senior, sales, and near-miss search behavior. It also creates a **Stripe Greenhouse demo source** (no pre-seeded jobs) for manual or async ingestion testing. The seed output prints the `companySourceId` to use with ingestion endpoints.

### Environment variables

Copy `.env.example` to `.env` and adjust as needed:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Yes (for worker/async ingestion) | Redis connection string |
| `API_PORT` | No | API listen port (default `4000`) |
| `JWT_SECRET` | Yes | Secret for signing session JWTs |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`; supports `Nd` or `Nh`) |
| `COOKIE_SECURE` | No | Set `true` when serving HTTPS (default off for local dev) |
| `ADMIN_EMAILS` | No | Comma-separated allowlist of admin emails for ingestion admin access. Empty or unset means no admins. Admin status is derived at runtime from normalized email membership — not stored in the database. |
| `SOURCE_STALE_THRESHOLD_MS` | No | Source staleness threshold for admin health signals |
| `INGESTION_SCHEDULER_ENABLED` | No | Opt-in scheduled ingestion in worker (default off) |
| `INGESTION_SCHEDULER_INTERVAL_MS` | No | Scheduled ingestion interval (default `3600000`; minimum `60000`) |
| `SAVED_SEARCH_CHECK_SCHEDULER_ENABLED` | No | Opt-in scheduled saved-search checks in worker (default off) |
| `SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS` | No | Scheduled saved-search check interval (default `3600000`; minimum `60000`) |
| `SAVED_SEARCH_CHECK_COOLDOWN_MS` | No | Per-search cooldown between scheduled checks (default equals interval) |

To demo ingestion admin, register a user whose email is listed in `ADMIN_EMAILS`, then sign in.

Start the API and web app in separate terminals:

```bash
pnpm --filter @rolesignal/api dev
pnpm --filter @rolesignal/web dev
```

Or run all workspace dev scripts in parallel (includes the worker; Redis must be running):

```bash
pnpm dev
```

To run search without the worker:

```bash
pnpm --filter @rolesignal/api dev
pnpm --filter @rolesignal/web dev
```

Default URLs:

- **API:** `http://localhost:4000` (configurable via `API_PORT` in `.env`)
- **Web UI:** `http://localhost:5173` (Vite default)

The web app proxies API routes during local development. Set `VITE_API_BASE_URL` in `apps/web/.env` if you need the frontend to call the API directly.

Web navigation:

- **Search** — `http://localhost:5173/` (public search; saved searches when signed in)
- **Sign in / Register** — `/login`, `/register`
- **Ingestion admin** — `http://localhost:5173/admin/ingestion` (admins only; nav link hidden for others)

### Optional: run ingestion

With Redis running, start the worker in a separate terminal:

```bash
pnpm --filter @rolesignal/worker dev
```

Admin-authenticated requests (browser session cookie or equivalent) are required for ingestion and source-management API calls. Example curl with a session cookie after logging in as an admin:

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/run" \
  --cookie "rolesignal_session=<token>"
```

Or enqueue async ingestion (requires Redis and the worker):

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}' \
  --cookie "rolesignal_session=<token>"
```

See [apps/worker/README.md](apps/worker/README.md) for scheduled ingestion, CLI enqueue, and polling run status.

## Demo walkthrough

1. Open `http://localhost:5173` and search without signing in.
2. Optionally select one or more target companies using the searchable company selector.
3. Search for one of the demo queries below.
4. Review ranked results: match tier badges, Direct / Related / Broader section headings when applicable, and fallback messaging when broader matches are shown.
5. Click a result to open the job detail drawer with metadata, lifecycle timestamps, experience requirements, and a readable match explanation.
6. Note the saved-search panel prompts you to **Sign in** while logged out.
7. **Register** or **Sign in**, then **Save search** to persist the query and company filter.
8. **Click** a saved search to apply it (normal search). **Check for new matches** runs a persisted check and surfaces **New match** badges.
9. Open an external posting from a result, return to the app, and (when signed in) answer the **applied?** prompt—**Yes** marks the job applied and removes it from subsequent authenticated search results.
10. Use the **notification bell** to see unseen new-match alert state; acknowledge alerts from the bell menu.
11. **Edit** a saved search (name, query, target companies). After criteria change, **Updated since last check** appears until you check again.
12. If your account email is in `ADMIN_EMAILS`, open **Ingestion admin** for source health, discovery/conversion, source registration, and enqueue sync.

For a fuller scripted demo (match experience, applied jobs, alerts, admin source health, discovery), see [docs/DEMO.md](docs/DEMO.md).

### Demo queries

| Query | What to expect |
| --- | --- |
| `entry level software engineer` | Entry-level software engineering titles rank above senior IC, management, sales, and non-SWE roles. |
| `new grad software engineer` | New grad, university, early career, and rotational program titles surface near the top. |
| `senior software engineer` | *Senior Software Engineer* and related senior IC titles rank above entry-level software engineering roles. |
| `frontend software engineer` | Frontend-specialized titles rank above unrelated DevOps or generic SWE noise (stronger on live ingested corpus). |
| `fullstack software engineer` | Fullstack titles and aligned SWE roles rank above generic unrelated software engineer listings. |
| `sales engineer` | *Sales Engineer*, *Solutions Engineer*, and related pre-sales titles rank above generic software engineering roles. |
| `backend engineer` | Backend, platform, and infrastructure engineering titles rank above unrelated product, data, and sales roles. |
| `astronaut surgeon` | No meaningful matches; results should be empty under the relevance cutoff. |

You can also try the same queries against the API directly:

```bash
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer"
curl -s "http://localhost:4000/search?query=frontend%20software%20engineer"
curl -s "http://localhost:4000/search?query=fullstack%20software%20engineer"
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer&companySlugs=lumina-software,harbor-analytics,cedar-networks"
```

## Internal engineering reports

These CLIs write JSON and/or Markdown reports under `.tmp/` at the repo root (gitignored). They are internal engineering artifacts for local regression and benchmarking—not deployed observability.

```bash
# Search relevance audit (fixture mode by default; use --mode=live against local DB corpus)
pnpm --filter @rolesignal/api search:audit
pnpm --filter @rolesignal/api search:audit -- --mode=live --top=20

# Search performance benchmark (live DB corpus; paginated candidate-generation path)
pnpm --filter @rolesignal/api search:perf
pnpm --filter @rolesignal/api search:perf -- --iterations=3 --warmup

# Ingestion metrics report
pnpm --filter @rolesignal/api ingestion:report
pnpm --filter @rolesignal/api ingestion:report -- --recent-hours=24
```

Run `pnpm --filter @rolesignal/api search:audit -- --help` (and similar) for full flags.

## API reference (abbreviated)

Base URL: `http://localhost:4000`

Full route layout and flows are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Below are the most common endpoints for local development and demos.

### Health and auth

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health check |
| `POST` | `/auth/register` | Public | Create account and session |
| `POST` | `/auth/login` | Public | Sign in |
| `POST` | `/auth/logout` | Session | Sign out |
| `GET` | `/auth/me` | Optional | Current user or `null`; includes runtime `isAdmin` from `ADMIN_EMAILS` |

Session auth uses an httpOnly cookie (`rolesignal_session`). Admin status is **not** stored in the database.

### Search and jobs

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/search` | Public (optional session) | Rank open jobs against a query; with a session, excludes the user's applied jobs |
| `GET` | `/jobs` | Public | List open jobs with company summary |
| `GET` | `/companies` | Public (`scope=searchable` default) | Companies for search filtering |
| `GET` | `/companies?scope=all` | Admin | All companies for admin UI |

**`GET /search` query parameters:**

- `query` (required) — non-empty search string
- `companySlugs` (optional) — comma-separated company slugs
- `limit`, `offset` (optional) — pagination for default paginated search

**Notable response fields:** each result includes `matchTier`, `matchCategory`, `matchedSignals`, `penalties`, and `isFallbackMatch`. `meta` includes pagination (`totalMatches`, `hasMore`, `limit`, `offset`), parsed `queryIntent`, and `matchGrouping` (strict/related/fallback counts and fallback copy).

Default paginated search uses Postgres candidate generation. Saved-search checks use full-corpus search internally.

### Applied jobs (authenticated)

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/applied-jobs` | Mark a job as applied (`{ "jobId": "..." }`); subsequent authenticated search excludes it |

There is no list/unmark API yet—see [docs/ROADMAP.md](docs/ROADMAP.md).

### Saved searches (authenticated)

All `/saved-searches*` routes require a session. Cross-user access returns `404`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/saved-searches` | List owned saved searches |
| `POST` | `/saved-searches` | Create |
| `GET` | `/saved-searches/:id` | Get one |
| `PATCH` | `/saved-searches/:id` | Update name, query, companies |
| `DELETE` | `/saved-searches/:id` | Delete |
| `POST` | `/saved-searches/:id/runs` | **Persisted check** — creates run/match rows and `newMatchJobIds` |
| `POST` | `/saved-searches/:id/run` | Non-persistent preview only |
| `POST` | `/saved-searches/:id/acknowledge-alerts` | Clear unseen bell alert state |
| `POST` | `/saved-searches/:id/view-new-matches` | Mark new matches viewed |
| `GET` | `/saved-searches/:id/runs` | Run history summaries |
| `GET` | `/saved-searches/:id/runs/:runId` | Run detail with per-match metadata |

**Apply** (click saved search row in UI) runs `GET /search` only—no persisted run.

### Ingestion and admin (authenticated admin)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/ingestion/source-health` | Source health overview (rollups, needs-attention, open jobs, recent errors) |
| `GET` | `/ingestion/sources` | List sources across companies |
| `POST` | `/ingestion/sources/:companySourceId/run` | Synchronous ingestion |
| `POST` | `/ingestion/sources/:companySourceId/enqueue` | Async ingestion via BullMQ |
| `POST` | `/ingestion/sources/batch-runs` | Batch enqueue |
| `GET` | `/ingestion/sources/:companySourceId/runs` | Recent runs for a source |
| `GET` | `/ingestion/runs/:ingestionRunId` | Run detail with connector errors |
| `POST` | `/companies` | Create company |
| `POST` | `/companies/bulk-import` | Bulk import companies |
| `PATCH` | `/companies/:companyId` | Update company fields |
| `POST` | `/companies/:companyId/sources/register` | Register Greenhouse, Lever, or Ashby source |
| `GET/PATCH` | `/companies/:companyId/sources/:sourceId` | List/get/update sources |
| `POST` | `/companies/:companyId/source-discoveries/run` | Run ATS discovery for a company |
| `GET` | `/companies/:companyId/source-discoveries` | List discoveries |
| `POST` | `/companies/:companyId/source-discoveries/:id/convert` | Convert discovery to source |
| `POST` | `/companies/:companyId/source-discoveries/:id/reject` | Reject a discovery |
| `GET` | `/source-discoveries/actionable` | Actionable discoveries queue |
| `POST` | `/source-discoveries/bulk-convert` | Bulk convert discoveries |
| `POST` | `/source-discoveries/batch-runs` | Enqueue batch discovery run |
| `GET` | `/source-discoveries/batch-runs` | List batch discovery runs |
| `GET` | `/source-discoveries/batch-runs/:runId` | Batch discovery run detail |

## How search scoring works

Search is **deterministic rule-based scoring**, not embeddings, LLM ranking, or semantic search.

1. **Query normalization** — Trim, lowercase, strip punctuation, collapse whitespace.
2. **Intent detection** — Role family, seniority, specialization (backend/frontend/fullstack/platform/etc.), and requested skills.
3. **Applied-job exclusion** — If the request has a session, exclude job IDs the user has marked applied.
4. **Candidate selection** — Default paginated search uses tiered Postgres filters to fetch a candidate set; saved searches and `pagination.mode: "all"` score the full open corpus.
5. **Scoring** — Title/metadata overlap, role-family alignment, specialization evidence, experience alignment for entry/new-grad intent, and mismatch penalties.
6. **Match presentation** — Results receive `matchTier` and `matchCategory` (strict / related / broader_fallback). UI groups Direct, Related, and Broader matches with explicit fallback messaging when strict specialization matches are sparse.
7. **Ranked results** — Scores 0–100; jobs below the relevance threshold are omitted; remaining results ordered highest score first.

Every result includes explanation fields so you can see why a job ranked where it did.

## How ingestion and lifecycle tracking work

1. **Source registration** — An admin registers a Greenhouse, Lever, or Ashby board/site slug or URL as a `CompanySource` linked to a company.
2. **Discovery (optional)** — Admin can scan company careers pages for ATS links, review discoveries, and convert them to sources (including bulk conversion).
3. **Fetch and persist** — Connectors pull listings, store raw payloads in `raw_job_posts`, and normalize title, location, URL, taxonomy fields, and experience requirements.
4. **Upsert jobs** — Normalized jobs are created or updated idempotently with `lastSeenAt` refreshed on every successful sighting.
5. **Closure rule** — Jobs missing from consecutive successful syncs increment `missingRunCount`; after **3** misses (`JOB_MISSING_RUN_CLOSE_THRESHOLD`), status moves to closed and `closedAt` is set.
6. **Reopen detection** — A previously closed job that reappears is reopened with `reopenedAt` and lifecycle counters reset.
7. **Observability** — Each run records counts and connector errors. Admin UI exposes source health, registration, discovery, enqueue, and run history.

## Running tests

```bash
pnpm typecheck
pnpm --filter @rolesignal/api test
pnpm --filter @rolesignal/web test
pnpm --filter @rolesignal/worker test
```

The monorepo has over **1,300 tests**. Latest local validation: API **1078**, web **244**, worker **35** (**1357** total).

## Current limitations

- **Local/dev/demo scope** — Not production-deployed; no hosted multi-tenant environment.
- **Demo search uses seeded data** — Demo queries exercise hand-authored seed jobs. Live ingested jobs appear in search after a successful ATS sync.
- **Admin access is an email allowlist** — `ADMIN_EMAILS` gates ingestion admin; no `User.isAdmin` column, full RBAC, or admin-management UI.
- **No email or push alerts** — In-app saved-search alert state exists (bell, badges, acknowledge); no outbound notifications or subscriptions.
- **Applied-job management is partial** — Mark-as-applied and search exclusion ship; list/unmark UI and APIs are not built yet.
- **Scheduled saved-search checks are opt-in** — Set `SAVED_SEARCH_CHECK_SCHEDULER_ENABLED=true` in the worker; not a user-facing scheduling product yet.
- **Saved searches use full-corpus search** — Correctness over the faster paginated candidate-generation path.
- **Large-corpus search latency** — Latest local `search:perf` on ~7.6k open jobs is multi-second p50; improving this is tracked on the roadmap.
- **Live relevance labels are sparse** — Live audit metrics are useful internally but not representative of final search quality without more label coverage.
- **Cross-source deduplication deferred** — Same job on multiple ATS sources may appear as separate rows.
- **No embeddings or semantic search** — Matching is deterministic and explainable by design.
- **Scheduled ingestion is opt-in** — Set `INGESTION_SCHEDULER_ENABLED=true` to enable periodic sync in the worker.

Planned next work is listed in [docs/ROADMAP.md](docs/ROADMAP.md).

## Project structure

```text
apps/api              Express API, search engine, connectors, ingestion, auth, saved searches
apps/web              React UI (search, auth, saved searches, ingestion admin)
apps/worker           BullMQ consumers (ingestion + source-discovery batch) and optional scheduled ingestion / saved-search checks
packages/shared       Shared TypeScript types
packages/ingestion-queue
                      BullMQ queue definitions shared by API and worker
prisma                Schema, migrations, seed data
docs                  Project spec, architecture, roadmap, demo guide
```

## Further reading

- [docs/DEMO.md](docs/DEMO.md) — scripted local demo (search, match experience, alerts, admin)
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — product problem and MVP scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system layout, search/ingestion flows, evaluation tooling
- [docs/ROADMAP.md](docs/ROADMAP.md) — completed milestones and planned branches
- [docs/ATS_INGESTION_DESIGN.md](docs/ATS_INGESTION_DESIGN.md) — ingestion pipeline design and implementation notes
- [apps/worker/README.md](apps/worker/README.md) — worker setup, async ingestion, and scheduling
- [AGENTS.md](AGENTS.md) — engineering conventions for contributors and AI assistants
