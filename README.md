# RoleSignal

RoleSignal is a company-focused job intelligence platform. It helps job seekers find relevant roles at target companies even when career pages use inconsistent titles and weak filters.

This repository is a TypeScript monorepo with a React frontend, Express API, PostgreSQL database, and a deterministic search engine that ranks jobs against role intent and explains each result.

**What works today (Phase 1):** seeded companies and jobs, REST API endpoints, explainable search ranking, optional company-targeted filtering, and a basic search UI.

**What comes later:** saved searches, authentication, external ATS ingestion, and background ingestion workers. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Tech stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL, Prisma
- **Testing:** Vitest (API search ranking tests)
- **Local infrastructure:** Docker Compose (PostgreSQL and Redis)

Redis and a worker app exist in the repo for future background jobs. They are not required for the Phase 1 demo.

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

The seed script loads **8 fictional companies** and **35 open jobs** with titles designed to exercise entry-level, backend/platform, senior, sales, and near-miss search behavior.

Start the API and web app in separate terminals:

```bash
pnpm --filter @rolesignal/api dev
pnpm --filter @rolesignal/web dev
```

Or run all workspace dev scripts in parallel:

```bash
pnpm dev
```

Default URLs:

- **API:** `http://localhost:4000` (configurable via `API_PORT` in `.env`)
- **Web UI:** `http://localhost:5173` (Vite default)

The web app proxies `/search` to the API during local development. Set `VITE_API_BASE_URL` in `apps/web/.env` if you need the frontend to call the API directly.

## Demo walkthrough

1. Open `http://localhost:5173`.
2. Optionally select one or more target companies.
3. Search for one of the demo queries below.
4. Review ranked results. Each result includes a numeric score, matched signals, and penalties.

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

List seeded companies.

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

### `GET /jobs`

List open seeded jobs with nested company summary.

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

### `GET /search?query=...&companySlugs=...`

Rank open jobs against a natural-language query. Optionally limit results to selected companies.

**Query parameters:**

- `query` (required) — non-empty search string
- `companySlugs` (optional) — comma-separated company slugs (for example, `lumina-software,harbor-analytics`). When omitted, search runs across all seeded open jobs. Unknown slugs return an empty result set with `200`.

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

## Running tests

```bash
pnpm --filter @rolesignal/api test
```

Vitest covers deterministic ranking behavior for entry-level software engineer, senior software engineer, and sales engineer queries.

## Current limitations

- **Seeded data only** — Results come from the local seed dataset, not live ATS feeds.
- **No saved searches or alerts**
- **No authentication**
- **No ingestion workers in use** — External ATS connectors and scheduled ingestion are future work.
- **Search UI scope** — The frontend implements search and company-targeted filtering; the jobs list endpoint remains API-accessible via curl or future UI work.

## Project structure

```text
apps/api      Express API, search engine, Vitest tests
apps/web      React search UI
apps/worker   Background worker scaffold (future ingestion jobs)
packages/shared
prisma        Schema, migrations, seed data
docs          Project spec, architecture, roadmap
```

## Further reading

- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — product problem and MVP scope
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system layout and layering
- [docs/ROADMAP.md](docs/ROADMAP.md) — phased delivery plan
- [AGENTS.md](AGENTS.md) — engineering conventions for contributors and AI assistants
