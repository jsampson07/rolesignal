# RoleSignal

RoleSignal is a company-focused job intelligence platform. It helps job seekers find relevant roles at target companies even when career pages use inconsistent titles and weak filters.

This repository is a TypeScript monorepo with a React frontend, Express API, PostgreSQL database, BullMQ worker, and a deterministic search engine that ranks jobs against role intent and explains each result.

**What works today:**

- **Search and ranking** — Seeded companies and jobs, explainable search with role-family and seniority intent, optional company-targeted filtering, and a search UI with job detail drawer.
- **Company and source management** — Company CRUD, Greenhouse board registration, and source enable/disable via REST API.
- **ATS ingestion** — Greenhouse connector fetches live postings, stores raw payloads, normalizes jobs, and records ingestion runs with connector errors.
- **Job lifecycle tracking** — `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, and reopen detection across repeated syncs.
- **Background worker** — BullMQ consumer for async ingestion and opt-in scheduled sync of enabled sources.

**What comes later:** saved searches, authentication, additional ATS connectors, and deployed infrastructure. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Tech stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL, Prisma
- **Queue / worker:** Redis, BullMQ
- **Testing:** Vitest, Supertest (254 tests across API and worker)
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

The web app proxies `/search` to the API during local development. Set `VITE_API_BASE_URL` in `apps/web/.env` if you need the frontend to call the API directly.

### Optional: run ingestion

With Redis running, start the worker in a separate terminal:

```bash
pnpm --filter @rolesignal/worker dev
```

Trigger a synchronous Greenhouse fetch (no Redis required):

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/run"
```

Or enqueue async ingestion (requires Redis and the worker):

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}'
```

See [apps/worker/README.md](apps/worker/README.md) for scheduled ingestion, CLI enqueue, and polling run status.

## Demo walkthrough

1. Open `http://localhost:5173`.
2. Optionally select one or more target companies using the searchable company selector.
3. Search for one of the demo queries below.
4. Review ranked results. Each card shows a numeric score, matched signals, and penalties.
5. Click a result to open the job detail drawer with full metadata, lifecycle timestamps, and match explanation.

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

### `GET /companies`

List companies.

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

Create a company.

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

**Response `409`:** duplicate slug.

### `GET /jobs`

List open jobs with nested company summary.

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

Register or reuse a Greenhouse `CompanySource` for an existing company. Accepts a bare board token (for example, `stripe`) or a recognized Greenhouse board/API URL. Does not run ingestion.

**Request body:**

```json
{ "input": "https://boards.greenhouse.io/stripe" }
```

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

List registered ATS sources for a company (including disabled sources). Does not run ingestion.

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

Get one registered source by id within a company. A source id that belongs to another company returns `404`.

**Response `200`:** same source object shape as a list item (top-level, not wrapped).

**Response `404`:** company or source not found.

### `PATCH /companies/:companyId/sources/:sourceId`

Update editable source fields. Does not run ingestion.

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

Example (API default port `4000`, overridable with `API_PORT`):

```bash
curl -s "http://localhost:4000/companies/<companyId>/sources"
curl -s "http://localhost:4000/companies/<companyId>/sources/<sourceId>"
curl -s -X PATCH "http://localhost:4000/companies/<companyId>/sources/<sourceId>" \
  -H "Content-Type: application/json" \
  -d '{"enabled":false}'
```

### `POST /ingestion/sources/:companySourceId/run`

Run ingestion synchronously for one enabled source. Fetches from the ATS connector, stores raw payloads, upserts normalized jobs, and applies lifecycle rules.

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

Enqueue async ingestion via BullMQ. Requires Redis and a running worker.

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

List recent ingestion runs for a source. Optional query parameter: `limit` (default 20, max 100).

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

Get one ingestion run with company source context and connector errors.

**Response `200`:** run object including nested `companySource` and `connectorErrors`.

**Response `404`:** run not found.

### `GET /search?query=...&companySlugs=...`

Rank open jobs against a natural-language query. Optionally limit results to selected companies.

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

## How search scoring works

Search is deterministic rule-based scoring, not embeddings or LLM ranking.

1. **Query normalization** — The query is trimmed, lowercased, punctuation is removed, and whitespace is collapsed before matching.
2. **Role family intent** — The engine infers whether the query targets software engineering, sales engineering, or another focus. A sales query treats generic "engineer" overlap differently from a software engineering query.
3. **Seniority intent** — The engine detects entry-level, senior IC, and management signals in the query (for example, "entry", "senior", "manager").
4. **Matched signals** — Positive evidence is recorded in `matchedSignals` (title/metadata matches, query token overlap, role-family alignment).
5. **Penalties** — Mismatches reduce the score and are listed in `penalties` (for example, a senior title when the query asks for entry level).
6. **Ranked results** — Each open job receives a score from 0–100. Jobs scoring below the relevance threshold are omitted. Remaining results are ordered highest score first.

Every result includes the explanation fields so you can see why a job ranked where it did.

## How ingestion and lifecycle tracking work

1. **Source registration** — A Greenhouse board token or URL is stored as a `CompanySource` linked to a company.
2. **Fetch and persist** — The connector pulls job listings, stores each raw payload in `raw_job_posts`, and normalizes title, location, URL, and taxonomy fields.
3. **Upsert jobs** — Normalized jobs are created or updated with `lastSeenAt` refreshed on every successful sighting.
4. **Closure rule** — Jobs missing from consecutive successful syncs increment `missingRunCount`; after a configurable threshold, status moves to closed and `closedAt` is set.
5. **Reopen detection** — A previously closed job that reappears is reopened with `reopenedAt` and lifecycle counters reset.
6. **Observability** — Each run records counts (`jobsFetched`, `jobsCreated`, `jobsUpdated`, `jobsClosed`) and any connector errors.

## Running tests

```bash
pnpm --filter @rolesignal/api test
pnpm --filter @rolesignal/worker test
```

Vitest covers search ranking, ingestion lifecycle, Greenhouse connector mapping, company/source routes, repositories, and worker job processing (254 tests total).

## Current limitations

- **Demo search uses seeded data** — The search UI and demo queries exercise hand-authored seed jobs. Live ingested jobs appear in search after a successful Greenhouse sync.
- **Greenhouse only** — The first ATS connector is implemented; Lever and others are planned.
- **No saved searches or alerts**
- **No authentication**
- **No admin UI for ingestion** — Source registration, ingestion triggers, and run status are API-accessible; the frontend focuses on search.
- **Scheduled ingestion is opt-in** — Set `INGESTION_SCHEDULER_ENABLED=true` to enable periodic sync in the worker.

## Project structure

```text
apps/api              Express API, search engine, connectors, ingestion services
apps/web              React search UI (company selector, results, detail drawer)
apps/worker           BullMQ consumer and optional scheduled ingestion
packages/shared       Shared TypeScript types
packages/ingestion-queue
                      BullMQ queue definitions shared by API and worker
prisma                Schema, migrations, seed data
docs                  Project spec, architecture, roadmap
```

## Further reading

- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — product problem and MVP scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system layout and layering
- [docs/ROADMAP.md](docs/ROADMAP.md) — phased delivery plan
- [apps/worker/README.md](apps/worker/README.md) — worker setup, async ingestion, and scheduling
- [AGENTS.md](AGENTS.md) — engineering conventions for contributors and AI assistants
