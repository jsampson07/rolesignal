# RoleSignal Architecture

## High-Level Architecture

RoleSignal is a TypeScript monorepo with:

- React + TypeScript frontend (Vite)
- Node.js + Express API
- PostgreSQL database
- Prisma ORM
- Redis queue backend
- BullMQ worker process
- Shared TypeScript packages (`shared`, `ingestion-queue`)

RoleSignal is **local/dev/demo-ready** and **portfolio/interview-ready**, not production-deployed. Search ranking is **deterministic and explainable**—not embeddings, LLM, or semantic search.

## System Diagram

```text
React Frontend
  ↓ REST/JSON (cookies for auth)
Express API
  ↓
PostgreSQL

Express API
  ↓ enqueue jobs
Redis + BullMQ
  ↓
Worker Process
  ├─ ingest-company-source → ATS Connectors (Greenhouse, Lever, Ashby) → PostgreSQL
  └─ run-source-discovery-batch → careers-page discovery → PostgreSQL
```

## Main Apps and Packages

| Path | Role |
| --- | --- |
| `apps/api` | Express API: search, auth, saved searches, ingestion, companies, source discovery, evaluation CLIs |
| `apps/web` | React UI: search, auth, saved searches, admin-gated ingestion admin |
| `apps/worker` | BullMQ consumers for ingestion and source-discovery batch jobs; opt-in scheduled ingestion and saved-search checks |
| `packages/shared` | Shared TypeScript types |
| `packages/ingestion-queue` | BullMQ queue definitions shared by API and worker |
| `prisma` | Schema, migrations, seed data |
| `docs` | Project documentation |

## Backend Layering

The API uses this separation:

| Layer | Responsibility |
| --- | --- |
| `routes` | HTTP request/response only |
| `services` | Business logic orchestration |
| `repositories` | Prisma/database access |
| `connectors` | External ATS fetching and source-specific normalization (no direct DB writes) |
| `search` | Query parsing, candidate resolution, scoring, match classification, explanations |
| `ingestion` | Metrics, source health overview helpers |
| `worker` (app) | Background jobs and schedulers |

## Auth and sessions

- **User model** — `User` stores `email` and `passwordHash`; no admin column in the database.
- **Sessions** — Register/login issue a JWT stored in an httpOnly cookie (`rolesignal_session`). `requireAuth` middleware attaches `userId`; `optionalAuth` allows anonymous access where needed.
- **Admin gate** — `isAdmin` on user responses is computed at runtime from normalized membership in the `ADMIN_EMAILS` env allowlist. `requireAdmin` middleware guards ingestion, source-management, and discovery routes.
- **Public read paths** — `GET /search`, `GET /jobs`, and `GET /companies` (default `scope=searchable`) do not require auth.
- **Applied jobs** — Authenticated `POST /applied-jobs` records a `UserJobApplication`. When `GET /search` runs with a session, applied job IDs are excluded from candidates so users stop rediscovering roles they already applied to.

## Search and ranking flow

```text
User query
  → normalize text and parse intent (role family, seniority, specialization, skills)
  → resolve exclusions (optional): authenticated user → exclude applied job IDs
  → resolve candidates:
       paginated default → Postgres tiered candidate filters (A → B → C → full corpus fallback)
       saved search / mode:all → full open-job corpus
  → score jobs in memory (deterministic rules + experience alignment)
  → classify match presentation (matchTier, matchCategory, fallback grouping)
  → paginate results (default) or return full ranked set (mode: all)
  → attach meta: queryIntent, matchGrouping, pagination
```

Search is public for `GET /search`; no session required. With a session, applied jobs are filtered out of results.

### Candidate generation scope

| Path | Candidate strategy | Why |
| --- | --- | --- |
| Default `GET /search` (paginated) | Postgres tiered filters via `resolveSearchCandidates` | Performance on large corpora |
| Saved-search checks | `pagination: { mode: "all" }` | Correctness over full open corpus |
| Explicit `pagination.mode: "all"` | Full corpus | Complete ranked result set |

**Do not** describe candidate generation as speeding up saved-search checks.

### Match presentation

After scoring, results receive:

- `matchTier` — strong / good / possible / weak (UI: Strong / Good / Possible / Low-confidence)
- `matchCategory` — strict / related / broader_fallback (UI sections: Direct / Related / Broader)
- `meta.matchGrouping` — strict/related/fallback counts and fallback copy when broader matches are shown

## Saved search flow

Authenticated user (session cookie on all `/saved-searches*` routes)

- Saved searches scoped by `SavedSearch.userId`
- Cross-user id access returns `404`
- API responses omit `userId`

**Apply** — click saved search row → `GET /search` only (no persisted run).

**Check for new matches**

```text
POST /saved-searches/:id/runs
  → run saved query against open jobs (full corpus)
  → persist SavedSearchRun and SavedSearchMatch rows
  → diff job IDs against prior run → newMatchJobIds
  → return search results plus run/match metadata
```

**Alert state**

```text
Check with new matches
  → UI shows new-match badges and unseen bell count
  → POST /saved-searches/:id/acknowledge-alerts clears bell state
  → POST /saved-searches/:id/view-new-matches marks matches viewed
```

**Edit** — PATCH name, query, and/or companySlugs. Frontend shows **Updated since last check** when criteria differ from the latest run until the user checks again.

`POST /saved-searches/:id/run` is a non-persistent preview (no run rows).

Opt-in worker scheduler can run persisted checks on a timer (`SAVED_SEARCH_CHECK_SCHEDULER_ENABLED`); this is env-gated background behavior, not a user-facing scheduling product.

## Applied jobs flow

Authenticated user marks a job as applied (search UI return prompt after opening an external posting, or equivalent API call):

```text
POST /applied-jobs { jobId }
  → upsert UserJobApplication for (userId, jobId)
  → subsequent GET /search with session excludes that jobId from candidates
```

There is no unmark/list endpoint yet; applied state is write-once from the current product surface and affects search exclusion only.

## Ingestion flow

```text
Company source (Greenhouse, Lever, or Ashby)
  → manual sync, async enqueue, batch enqueue, or opt-in scheduled job
  → ATS connector fetches jobs
  → raw job post stored (raw_job_posts)
  → normalized job upserted (including experience fields)
  → lifecycle fields updated (first/last seen, closure, reopen)
  → ingestion run recorded with connector errors
```

**Source discovery (admin)**

```text
POST /companies/:companyId/source-discoveries/run
  → scan careers page for ATS links
  → review / reject / convert discoveries
  → bulk convert via /source-discoveries/bulk-convert
  → converted sources follow normal ingestion flow
```

**Source health (admin)**

`GET /ingestion/source-health` aggregates per-source health status, provider rollups, needs-attention signals, open-job counts, and recent connector-error counts for the admin UI.

Ingestion admin UI (`/admin/ingestion`) calls these REST endpoints with session cookies.

## Evaluation and reporting tooling

Internal engineering CLIs (not production observability):

| CLI | Purpose |
| --- | --- |
| `pnpm --filter @rolesignal/api search:audit` | Relevance audit harness; fixture and live modes; labeled benchmark metrics |
| `pnpm --filter @rolesignal/api search:perf` | Search performance baseline on paginated candidate-generation path |
| `pnpm --filter @rolesignal/api ingestion:report` | Ingestion metrics report (runs, failures, staleness) |

Reports are written under `.tmp/` (gitignored). Regenerate locally; do not treat checked-in `.tmp` files as canonical documentation.

Phrase benchmark numbers as **latest local benchmark/report**, with caveats for sparse live labels and non-production scope.

## Frontend auth and gating

- **AuthContext** — Loads `GET /auth/me` on mount; exposes `user`, `isLoading`, `login`, `register`, `logout`. API clients use `credentials: 'include'`.
- **SavedSearchAlertsProvider** — Tracks saved searches, check status, unseen alert counts, acknowledge flow.
- **Saved searches UI** — Logged-out users see a sign-in prompt; authenticated users get full save/apply/check/edit/delete.
- **Applied jobs UI** — After returning from an external posting, signed-in users may see an applied prompt; confirming marks the job and excludes it from later authenticated search.
- **Admin route** — `AdminRoute` wraps `/admin/ingestion`: redirects anonymous users to login; shows access denied for signed-in non-admins. Nav shows **Ingestion admin** only when `user.isAdmin === true`.

## Key API route groups

| Prefix | Notes |
| --- | --- |
| `/health`, `/auth/*` | Health and session auth |
| `/search`, `/jobs`, `/companies` | Public read; companies `scope=all` requires admin |
| `/applied-jobs` | Authenticated mark-as-applied (`POST /`) |
| `/saved-searches/*` | Authenticated per-user saved searches and alert endpoints |
| `/ingestion/*` | Admin ingestion, source health, batch enqueue |
| `/companies/:id/sources/*` | Admin source registration and management |
| `/companies/:id/source-discoveries/*` | Admin per-company discovery |
| `/source-discoveries/*` | Admin batch discovery and bulk convert |

See [README.md](../README.md) for an abbreviated endpoint list and [docs/DEMO.md](DEMO.md) for a walkthrough.

## Honest limitations (architecture-relevant)

- No production deployment topology documented or implemented
- No email/push alert pipeline
- No embeddings / LLM / semantic search layer
- No cross-source deduplication
- Admin access via `ADMIN_EMAILS` allowlist only (no full RBAC)
- Live relevance labels sparse—audit metrics are internal regression signals
