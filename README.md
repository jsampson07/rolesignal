# RoleSignal

RoleSignal is a company-targeted job intelligence platform and role-matching engine. It helps job seekers find relevant roles at target companies even when career pages use inconsistent titles and weak filters.

This repository is a TypeScript monorepo with a React frontend, Express API, PostgreSQL database, BullMQ worker, and a deterministic search engine that ranks jobs against role intent and explains each result.

**What works today:**

- **Search and ranking** — Deterministic role-family and seniority intent, optional company-targeted filtering, experience-aware entry/new-grad matching, compact result cards, and a job detail drawer with match explanations and experience fields. Public search works without signing in.
- **Auth and user accounts** — Register, login, logout, and `GET /auth/me` with JWT-backed httpOnly cookie sessions (`rolesignal_session`). Frontend `AuthContext` drives nav auth state.
- **Per-user saved searches** — Authenticated users can save, apply, check, edit, and delete their own saved searches. Cross-user access returns `404`. Responses do not expose `userId`.
- **Saved-search checking and editing** — Apply vs **Check for new matches**, persisted `SavedSearchRun` / `SavedSearchMatch` rows, **New match** badges from `newMatchJobIds`, and inline edit for name, role query, and target companies. Criteria freshness shows **Updated since last check** when criteria changed since the latest check; checking again clears the warning.
- **Company and source management** — `GET /companies` is public for search/company filtering. Company create, ATS source register/list/update, and ingestion endpoints require an authenticated admin (`ADMIN_EMAILS` allowlist).
- **ATS ingestion** — **Greenhouse, Lever, and Ashby** connectors fetch live postings, store raw payloads, normalize jobs (including experience requirements), upsert idempotently, and record ingestion runs with connector errors.
- **Admin-gated ingestion UI** — `/admin/ingestion` for admins only: source registration, source management, ingestion enqueue, and run history. Nav link is hidden unless `isAdmin` is true on the current user.
- **Job lifecycle tracking** — `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, conservative closure, and reopen detection across repeated syncs.
- **Background worker** — BullMQ consumer for async ingestion and opt-in scheduled sync of enabled sources.

RoleSignal is **local/dev/demo-ready**, not production-deployed or multi-tenant. See [docs/ROADMAP.md](docs/ROADMAP.md) for completed milestones, deferred work, and planned branches.

## Tech stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL, Prisma
- **Queue / worker:** Redis, BullMQ
- **Testing:** Vitest, Supertest, React Testing Library (roughly 500 tests across API, worker, and web)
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
4. Review ranked results. Each card shows score, matched signals, penalties, and an experience badge when applicable.
5. Click a result to open the job detail drawer with metadata, lifecycle timestamps, experience requirements, and match explanation.
6. Note the saved-search panel prompts you to **Sign in** while logged out.
7. **Register** or **Sign in**, then **Save search** to persist the query and company filter.
8. **Click** a saved search to apply it (normal search). **Check for new matches** runs a persisted check and surfaces **New match** badges.
9. **Edit** a saved search (name, query, target companies). After criteria change, **Updated since last check** appears until you check again.
10. If your account email is in `ADMIN_EMAILS`, open **Ingestion admin** to register a Greenhouse, Lever, or Ashby source and enqueue a sync.

For a fuller scripted demo (auth, saved-search edit/freshness, admin gating), see [docs/DEMO.md](docs/DEMO.md).

### Demo queries

| Query | What to expect |
| --- | --- |
| `entry level software engineer` | Entry-level software engineering titles (for example, *New Grad Software Engineer*, *Software Engineer I*, *Backend Engineer I*) rank above senior IC, management, sales, and non-SWE roles. |
| `new grad software engineer` | New grad, university, early career, and rotational program titles surface near the top. |
| `senior software engineer` | *Senior Software Engineer* and related senior IC titles rank above entry-level software engineering roles. |
| `sales engineer` | *Sales Engineer*, *Solutions Engineer*, and related pre-sales titles rank above generic software engineering roles. |
| `backend engineer` | Backend, platform, and infrastructure engineering titles rank above unrelated product, data, and sales roles. |
| `astronaut surgeon` | No meaningful matches; results should be empty under the relevance cutoff. |

You can also try the same queries against the API directly:

```bash
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer"
curl -s "http://localhost:4000/search?query=new%20grad%20software%20engineer"
curl -s "http://localhost:4000/search?query=senior%20software%20engineer"
curl -s "http://localhost:4000/search?query=sales%20engineer"
curl -s "http://localhost:4000/search?query=backend%20engineer"
curl -s "http://localhost:4000/search?query=astronaut%20surgeon"
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer&companySlugs=lumina-software,harbor-analytics,cedar-networks"
```

## API reference

Base URL: `http://localhost:4000`

### `GET /health`

Health check.

**Response `200`:**

```json
{ "status": "ok" }
```

### Auth

Session auth uses an httpOnly cookie (`rolesignal_session`) set on register/login. The browser sends it automatically; curl clients must pass `--cookie`.

#### `POST /auth/register`

Create an account and start a session.

**Request body:**

```json
{
  "email": "you@example.com",
  "password": "your-password"
}
```

**Response `201`:**

```json
{
  "user": {
    "id": "...",
    "email": "you@example.com",
    "isAdmin": false,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

`isAdmin` is `true` when the normalized email is in `ADMIN_EMAILS`. Admin status is not stored in the database.

#### `POST /auth/login`

Sign in and refresh the session cookie. **Response `200`:** same user shape as register.

#### `POST /auth/logout`

Clear the session cookie. **Response `204`.**

#### `GET /auth/me`

Return the current user or `null`. Works without a session.

**Response `200` (signed in):**

```json
{
  "user": {
    "id": "...",
    "email": "you@example.com",
    "isAdmin": true,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

**Response `200` (signed out):**

```json
{ "user": null }
```

### `GET /companies`

List companies. **Public** — no auth required (supports logged-out search and company filtering).

**Response `200`:**

```json
{
  "companies": [
    {
      "id": "...",
      "name": "Lumina Software",
      "slug": "lumina-software",
      "websiteUrl": "https://lumina-software.example",
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

### `POST /companies`

Create a company. **Requires admin** (authenticated user whose email is in `ADMIN_EMAILS`).

**Request body:**

```json
{
  "name": "Acme Corp",
  "slug": "acme-corp",
  "websiteUrl": "https://acme.example"
}
```

- `name` (required) — non-empty string
- `slug` (optional) — URL-safe identifier; auto-generated from name when omitted
- `websiteUrl` (optional) — string or `null`

**Response `201`:**

```json
{
  "company": {
    "id": "...",
    "name": "Acme Corp",
    "slug": "acme-corp",
    "websiteUrl": "https://acme.example",
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

**Response `401`:** not signed in. **Response `403`:** not an admin. **Response `409`:** duplicate slug.

### `GET /jobs`

List open jobs with nested company summary. **Public.**

**Response `200`:**

```json
{
  "jobs": [
    {
      "id": "...",
      "companyId": "...",
      "title": "New Grad Software Engineer",
      "description": "...",
      "location": "San Francisco, CA",
      "jobUrl": "...",
      "roleFamily": "software_engineering",
      "seniority": "entry",
      "employmentType": "full_time",
      "experienceMinYears": 0,
      "experienceMaxYears": 2,
      "experienceRequirementText": "0-2 years of experience",
      "experienceConfidence": "medium",
      "status": "open",
      "firstSeenAt": "...",
      "lastSeenAt": "...",
      "closedAt": null,
      "reopenedAt": null,
      "missingRunCount": 0,
      "externalJobId": null,
      "companySourceId": null,
      "createdAt": "...",
      "updatedAt": "...",
      "company": {
        "id": "...",
        "name": "Lumina Software",
        "slug": "lumina-software",
        "websiteUrl": "https://lumina-software.example"
      }
    }
  ]
}
```

### `POST /companies/:companyId/sources/register`

Register or reuse a `CompanySource` for an existing company. Supports **Greenhouse**, **Lever**, and **Ashby**. Does not run ingestion. **Requires admin.**

**Request body:**

```json
{
  "input": "https://boards.greenhouse.io/stripe",
  "provider": "greenhouse"
}
```

- `input` (required) — board/site slug or recognized provider URL (for example, `stripe`, `https://jobs.lever.co/acme`, `https://jobs.ashbyhq.com/exampleco`)
- `provider` (optional) — `"greenhouse"` (default), `"lever"`, or `"ashby"`

**Response `200`:**

```json
{
  "id": "...",
  "companyId": "...",
  "provider": "greenhouse",
  "externalId": "stripe",
  "displayName": "Stripe Greenhouse board",
  "enabled": true,
  "outcome": "created"
}
```

`outcome` is `"reused"` when a matching source already exists for the company.

### `GET /companies/:companyId/sources`

List registered ATS sources for a company (including disabled sources). Does not run ingestion. **Requires admin.**

**Response `200`:**

```json
{
  "sources": [
    {
      "id": "...",
      "companyId": "...",
      "provider": "greenhouse",
      "externalId": "stripe",
      "displayName": "Stripe Greenhouse board",
      "enabled": true,
      "lastSuccessfulRunAt": "...",
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

**Response `404`:** company not found.

### `GET /companies/:companyId/sources/:sourceId`

Get one registered source by id within a company. **Requires admin.** A source id that belongs to another company returns `404`.

**Response `200`:** same source object shape as a list item (top-level, not wrapped).

**Response `404`:** company or source not found.

### `PATCH /companies/:companyId/sources/:sourceId`

Update editable source fields. Does not run ingestion. **Requires admin.**

**Request body** (at least one field required):

```json
{
  "enabled": false,
  "displayName": "Stripe careers (Greenhouse)"
}
```

- `enabled` (optional boolean)
- `displayName` (optional string or `null`; empty string clears the label)

**Response `200`:** updated source object (same shape as `GET` one source).

**Response `400`:** missing or invalid body.

**Response `404`:** company or source not found.

### `POST /ingestion/sources/:companySourceId/run`

Run ingestion synchronously for one enabled source. **Requires admin.**

**Response `200`:**

```json
{
  "ingestionRunId": "...",
  "status": "success",
  "jobsFetched": 12,
  "jobsCreated": 8,
  "jobsUpdated": 4,
  "jobsClosed": 0
}
```

**Response `404`:** source not found.

**Response `409`:** source disabled.

**Response `500`:** ingestion failed (includes `ingestionRunId` when available).

### `POST /ingestion/sources/:companySourceId/enqueue`

Enqueue async ingestion via BullMQ. Requires Redis, a running worker, and **admin** auth.

**Request body** (optional):

```json
{ "triggeredBy": "api-enqueue" }
```

**Response `202`:**

```json
{
  "status": "queued",
  "queueName": "ingestion",
  "jobName": "ingest-company-source",
  "jobId": "...",
  "companySourceId": "...",
  "triggeredBy": "api-enqueue"
}
```

**Response `503`:** Redis unavailable.

### `GET /ingestion/sources/:companySourceId/runs`

List recent ingestion runs for a source. **Requires admin.** Optional query parameter: `limit` (default 20, max 100).

**Response `200`:**

```json
{
  "companySourceId": "...",
  "runs": [
    {
      "id": "...",
      "status": "success",
      "triggeredBy": "manual",
      "startedAt": "...",
      "finishedAt": "...",
      "jobsFetched": 12,
      "jobsCreated": 8,
      "jobsUpdated": 4,
      "jobsClosed": 0,
      "errorMessage": null,
      "connectorErrors": []
    }
  ]
}
```

### `GET /ingestion/runs/:ingestionRunId`

Get one ingestion run with company source context and connector errors. **Requires admin.**

**Response `200`:** run object including nested `companySource` and `connectorErrors`.

**Response `404`:** run not found.

### `GET /search?query=...&companySlugs=...`

Rank open jobs against a natural-language query. **Public.** Optionally limit results to selected companies.

**Query parameters:**

- `query` (required) — non-empty search string
- `companySlugs` (optional) — comma-separated company slugs (for example, `lumina-software,harbor-analytics`). When omitted, search runs across all open jobs. Unknown slugs return an empty result set with `200`.

**Response `200`:**

```json
{
  "query": "entry level software engineer",
  "companySlugs": ["lumina-software", "harbor-analytics"],
  "results": [
    {
      "job": { "...": "..." },
      "score": 42,
      "matchedSignals": ["query overlap: software, engineer"],
      "penalties": ["title contains senior"]
    }
  ],
  "meta": {
    "resultCount": 1,
    "searchedCompanySlugs": ["lumina-software", "harbor-analytics"],
    "searchedCompanyCount": 2
  }
}
```

Results are sorted by score descending. When scores tie, titles are ordered alphabetically. `companySlugs` is included only when a non-empty company filter was provided. `meta.resultCount` always matches `results.length`. When no company filter is applied, `meta` contains only `resultCount`.

**Response `400`:**

```json
{ "error": "query is required" }
```

### Saved searches

Saved searches are **authenticated and per-user**. All `/saved-searches*` routes require a valid session. Cross-user access returns `404`. Responses do not include `userId`.

The search UI uses two distinct actions:

- **Apply** (click saved search row) — runs `GET /search` with the saved query; no persisted run.
- **Check for new matches** — runs `POST /saved-searches/:id/runs`; creates `SavedSearchRun` and `SavedSearchMatch` rows and returns `newMatchJobIds`.

`POST /saved-searches/:id/run` is a **non-persistent preview** (no run history); the UI check button does not use it.

After editing criteria (query or target companies), the UI shows **Updated since last check** until the user runs **Check for new matches** again.

#### `GET /saved-searches`

List the current user's saved searches. **Requires auth.**

**Response `200`:**

```json
{
  "savedSearches": [
    {
      "id": "...",
      "name": "Entry-level SWE",
      "query": "entry level software engineer",
      "companySlugs": ["lumina-software"],
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

#### `POST /saved-searches`

Create a saved search. **Requires auth.**

**Request body:**

```json
{
  "query": "entry level software engineer",
  "companySlugs": ["lumina-software", "harbor-analytics"],
  "name": "Entry-level SWE"
}
```

- `query` (required) — non-empty string
- `companySlugs` (optional) — array of company slugs
- `name` (optional) — string or `null`

**Response `201`:** `{ "savedSearch": { ... } }`

#### `GET /saved-searches/:id`

Get one saved search owned by the current user. **Response `404`** if not found or not owned.

#### `PATCH /saved-searches/:id`

Update `name`, `query`, and/or `companySlugs` (at least one field required). **Requires auth.**

#### `DELETE /saved-searches/:id`

Delete a saved search. **Response `204`** on success.

#### `POST /saved-searches/:id/run`

**Non-persistent preview.** Re-runs the saved query and returns current search results without creating run history. **Requires auth.**

**Response `200`:**

```json
{
  "savedSearch": { "...": "..." },
  "search": { "...": "same shape as GET /search" }
}
```

#### `POST /saved-searches/:id/runs`

**Persisted check.** Creates a `SavedSearchRun`, stores `SavedSearchMatch` rows, and diffs against the prior run to compute new matches. **Requires auth.**

**Response `201`:**

```json
{
  "savedSearch": { "...": "..." },
  "run": {
    "id": "...",
    "savedSearchId": "...",
    "query": "entry level software engineer",
    "companySlugs": ["lumina-software"],
    "status": "success",
    "startedAt": "...",
    "finishedAt": "...",
    "matchCount": 2,
    "newMatchCount": 1
  },
  "search": { "...": "same shape as GET /search" },
  "matches": [
    {
      "jobId": "...",
      "rank": 1,
      "score": 90,
      "isNewMatch": true,
      "matchedSignals": ["..."],
      "penalties": []
    }
  ],
  "newMatchJobIds": ["..."]
}
```

#### `GET /saved-searches/:id/runs`

List run summaries for a saved search (newest first). The UI uses the latest run for check status. Does not include per-match detail. **Requires auth.**

**Response `200`:**

```json
{
  "savedSearch": { "...": "..." },
  "runs": [
    {
      "id": "...",
      "savedSearchId": "...",
      "query": "...",
      "companySlugs": ["..."],
      "status": "success",
      "startedAt": "...",
      "finishedAt": "...",
      "matchCount": 2,
      "newMatchCount": 1
    }
  ]
}
```

#### `GET /saved-searches/:id/runs/:runId`

Run detail with per-match metadata (`jobId`, `rank`, `score`, `isNewMatch`, signals, penalties). Does not embed full job objects. **Requires auth.**

## How search scoring works

Search is deterministic rule-based scoring, not embeddings or LLM ranking.

1. **Query normalization** — The query is trimmed, lowercased, punctuation is removed, and whitespace is collapsed before matching.
2. **Role family intent** — The engine infers whether the query targets software engineering, sales engineering, or another focus. A sales query treats generic "engineer" overlap differently from a software engineering query.
3. **Seniority intent** — The engine detects entry-level, senior IC, and management signals in the query (for example, "entry", "senior", "manager").
4. **Experience alignment** — For entry-level and new-grad queries, listed experience requirements can add matched signals or penalties (surfaced in result cards and the job detail drawer).
5. **Matched signals** — Positive evidence is recorded in `matchedSignals` (title/metadata matches, query token overlap, role-family alignment).
6. **Penalties** — Mismatches reduce the score and are listed in `penalties` (for example, a senior title when the query asks for entry level).
7. **Ranked results** — Each open job receives a score from 0–100. Jobs scoring below the relevance threshold are omitted. Remaining results are ordered highest score first.

Every result includes the explanation fields so you can see why a job ranked where it did.

## How ingestion and lifecycle tracking work

1. **Source registration** — An admin registers a Greenhouse, Lever, or Ashby board/site slug or URL as a `CompanySource` linked to a company (`provider` field selects the connector).
2. **Fetch and persist** — The connector pulls job listings, stores each raw payload in `raw_job_posts`, and normalizes title, location, URL, taxonomy fields, and experience requirements.
3. **Upsert jobs** — Normalized jobs are created or updated idempotently with `lastSeenAt` refreshed on every successful sighting.
4. **Closure rule** — Jobs missing from consecutive successful syncs increment `missingRunCount`; after a configurable threshold, status moves to closed and `closedAt` is set.
5. **Reopen detection** — A previously closed job that reappears is reopened with `reopenedAt` and lifecycle counters reset.
6. **Observability** — Each run records counts (`jobsFetched`, `jobsCreated`, `jobsUpdated`, `jobsClosed`) and any connector errors. The ingestion admin UI at `/admin/ingestion` exposes registration, enqueue, and run history for admin users.

## Running tests

```bash
pnpm --filter @rolesignal/api test
pnpm --filter @rolesignal/worker test
pnpm --filter @rolesignal/web test
```

Vitest covers search ranking, experience alignment, ingestion lifecycle, multi-provider connectors, auth, saved-search routes, company/source routes, repositories, worker job processing, and web display utilities (roughly 500 tests across API, worker, and web as of this docs update).

## Current limitations

- **Local/dev/demo scope** — Not production-deployed; no hosted multi-tenant environment.
- **Demo search uses seeded data** — Demo queries exercise hand-authored seed jobs. Live ingested jobs appear in search after a successful ATS sync.
- **Admin access is an email allowlist** — `ADMIN_EMAILS` gates ingestion admin; there is no `User.isAdmin` column, RBAC, or admin-management UI.
- **No alerts or scheduled checks** — No in-app notifications, email, quotas, subscriptions, or background saved-search evaluation.
- **No dedicated check-summary API** — Latest check status is inferred from `GET /saved-searches/:id/runs` (optional polish: `feat/saved-search-check-summary-api`).
- **Scheduled ingestion is opt-in** — Set `INGESTION_SCHEDULER_ENABLED=true` to enable periodic sync in the worker.

Planned next work is listed in [docs/ROADMAP.md](docs/ROADMAP.md).

## Project structure

```text
apps/api              Express API, search engine, connectors, ingestion, auth, saved searches
apps/web              React UI (search, auth, saved searches, ingestion admin)
apps/worker           BullMQ consumer and optional scheduled ingestion
packages/shared       Shared TypeScript types
packages/ingestion-queue
                      BullMQ queue definitions shared by API and worker
prisma                Schema, migrations, seed data
docs                  Project spec, architecture, roadmap, demo guide
```

## Further reading

- [docs/DEMO.md](docs/DEMO.md) — scripted local demo (search, auth, saved searches, ingestion admin)
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — product problem and MVP scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system layout and layering
- [docs/ROADMAP.md](docs/ROADMAP.md) — completed milestones and planned branches
- [apps/worker/README.md](apps/worker/README.md) — worker setup, async ingestion, and scheduling
- [AGENTS.md](AGENTS.md) — engineering conventions for contributors and AI assistants
