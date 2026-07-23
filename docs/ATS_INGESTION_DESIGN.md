# ATS Ingestion Pipeline — Engineering Design

> **Design + implementation reference.** The ingestion pipeline described here is **implemented** for **Greenhouse, Lever, and Ashby**, including raw storage, lifecycle tracking (closure/reopen), worker enqueue/schedule, source discovery and bulk conversion, admin source health overview, ingestion metrics reporting, and the `/admin/ingestion` UI. Ingestion and source-management API routes plus the admin UI are gated by an **`ADMIN_EMAILS` env allowlist** (not a database admin role). `GET /companies` remains public for search (`scope=searchable` default). For current setup and API behavior, see [README.md](../README.md), [docs/ARCHITECTURE.md](ARCHITECTURE.md), and [ROADMAP.md](ROADMAP.md). Earlier sections retain design rationale; §15 PR sequence is **historical**.

**Current status:** Implemented (local/dev/demo scope)  
**Audience:** Contributors extending ingestion, discovery, or admin observability in this monorepo

## Implementation status (2026)

| Capability | Status |
| --- | --- |
| Greenhouse / Lever / Ashby connectors | Shipped |
| `CompanySource`, `RawJobPost`, `IngestionRun`, `ConnectorError` | Shipped |
| `Job.externalJobId`, `Job.companySourceId`, upsert by source + external id | Shipped |
| Lifecycle: `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, reopen (`reopenedAt`); close after 3 missing successful runs | Shipped |
| Experience fields on ingest (`experienceMinYears` / `MaxYears` / `RequirementText` / `Confidence`) | Shipped |
| Manual sync + async BullMQ enqueue + batch enqueue | Shipped |
| Opt-in scheduled ingestion (worker) | Shipped |
| Source-discovery batch worker (`run-source-discovery-batch`) | Shipped |
| `/admin/ingestion` UI | Shipped |
| Per-company source discovery + review/convert | Shipped |
| Batch discovery + bulk convert | Shipped |
| `GET /ingestion/source-health` + admin health overview UI | Shipped |
| `pnpm --filter @rolesignal/api ingestion:report` | Shipped |
| Cross-source deduplication | Deferred |
| Production deployment | Deferred |

This document is the ingestion **design + implementation** reference for Greenhouse, Lever, and Ashby. Earlier sections retain design rationale (including Greenhouse-first sequencing); the status table above is the shipped checklist. Aligned with `apps/api`, `apps/worker`, `prisma`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, and `AGENTS.md`.

---

## 1. Problem and goal

### Problem (original)

Initially, all jobs in PostgreSQL came from `prisma/seed.ts`. Search and ranking needed a path to real ATS data with an audit trail for fetches, normalization, and posting closure.

### Current state

The corpus is **hybrid**: hand-authored seed jobs for local ranking demos plus ingested open jobs from configured `CompanySource` rows. Search reads all `status = open` jobs. Admin tooling covers registration, discovery, conversion, health, runs, and metrics reporting.

### Goal

Build a reliable **ingestion pipeline** that:

1. Fetches public job listings from configured company ATS sources.
2. Stores immutable-ish **raw** payloads for debugging and reprocessing.
3. **Normalizes** external postings into the existing `Job` shape (title, description, location, URLs, role metadata).
4. **Upserts** jobs idempotently so repeated runs do not duplicate rows.
5. Updates **lifecycle** fields (`firstSeenAt`, `lastSeenAt`, `status`) as listings appear and disappear.
6. Records **ingestion runs** and connector failures for observability.

The pipeline must respect project layering: connectors fetch and normalize; services orchestrate; repositories persist. Connectors must not call Prisma directly (`AGENTS.md`).

---

## 2. Why ATS ingestion followed seeded search (historical rationale)

Phase 1 delivered the product’s core value on **controlled data**: seeded companies, normalized `Job` rows, deterministic search with explanations, and API/UI integration. That validated ranking behavior (entry-level vs senior, sales vs SWE, company filters) without network or ATS variability.

Ingestion was the natural next step. The gaps below are **historical** (pre-Phase 2); they are shipped now—see the status table at the top.

| Already in place (Phase 1) | Was missing then (now shipped) |
| --- | --- |
| `Company` + `Job` with `status`, `firstSeenAt`, `lastSeenAt` | `CompanySource` linking company → ATS config |
| Search reads **open** jobs | Fresh data from real career pages via connectors |
| Normalized fields used by ranking | Population of taxonomy + experience fields from ATS text |
| Docker Compose **PostgreSQL + Redis**, worker scaffold | Manual/async/scheduled ingestion + discovery workers |
| Architecture ingestion flow (high level) | Raw storage, runs, errors, source health, metrics report |

Without ingestion, RoleSignal remains a search demo. With ingestion, the same search engine runs against target companies’ live boards—matching the product spec’s “company-focused job intelligence” positioning.

`docs/ROADMAP.md` Phase 2 (company sources and ATS ingestion for Greenhouse/Lever/Ashby) matches this sequencing.

---

## 3. ATS providers: Greenhouse, Lever, and Ashby (all implemented)

### Greenhouse

- **Public Job Board API** (no API key for read-only board listings):  
  `GET https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs`
- Optional per-job detail for full description:  
  `GET https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs/{job_id}`
- **Configuration per company:** `board_token` (Greenhouse board slug), stored on `CompanySource.externalId`.
- **Local seed:** fictional ranking companies plus a Stripe Greenhouse demo `CompanySource` for manual/async ingestion testing; additional boards via admin registration or discovery.

### Lever

- Implemented as a second `AtsProvider` with provider-specific URL parsing and field mapping.
- Same normalized external job type and ingestion service as Greenhouse.

### Ashby

- Implemented as a third `AtsProvider` (`jobs.ashbyhq.com` site slugs and URLs).
- Registered via `POST /companies/:companyId/sources/register` with `provider: "ashby"`.

### Explicitly not in scope

Workday scraping, LinkedIn, authenticated ATS admin APIs, and “every ATS” (`docs/PROJECT_SPEC.md` out of scope).

---

## 4. Connector interface (implemented)

Connectors live under **`apps/api/src/connectors/`**. Types live in `apps/api/src/connectors/types.ts` (see §13 for worker package boundary notes). Each ATS implements a small, testable interface.

```typescript
/** Which ATS implementation to use. */
export type AtsProvider = "greenhouse" | "lever" | "ashby";

/** Resolved config for one company source (from DB, validated). */
export type CompanySourceConfig = {
  companySourceId: string;
  companyId: string;
  provider: AtsProvider;
  /** Provider-specific, e.g. Greenhouse board_token */
  externalId: string;
  enabled: boolean;
};

/** Result of a single fetch; no DB access. */
export type ConnectorFetchResult = {
  provider: AtsProvider;
  externalId: string;
  fetchedAt: Date;
  jobs: NormalizedExternalJob[];
  /** Opaque provider payloads keyed by provider job id (for raw_job_posts). */
  rawByExternalJobId: Record<string, unknown>;
};

export interface AtsConnector {
  readonly provider: AtsProvider;
  /** Validate config shape before persistence (Zod). */
  validateConfig(config: unknown): CompanySourceConfig;
  /** Fetch all public listings for this source. */
  fetchJobs(source: CompanySourceConfig): Promise<ConnectorFetchResult>;
}
```

**Registry** (thin module):

```typescript
export function getConnector(provider: AtsProvider): AtsConnector;
```

**Rules:**

- Connectors perform HTTP only + parsing + mapping to `NormalizedExternalJob`.
- Throw typed errors (`ConnectorError`) with `code`, `message`, `retryable`, optional `cause`—never swallow failures.
- No Prisma, no BullMQ imports inside connectors.

---

## 5. Data flow

End-to-end flow for one company source (manual trigger first; worker later):

```text
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│ CompanySource   │────▶│ IngestionService │────▶│ AtsConnector        │
│ (DB config)     │     │ (orchestration)  │     │ .fetchJobs()        │
└─────────────────┘     └────────┬─────────┘     └──────────┬──────────┘
                                 │                          │
                                 │                   HTTP → ATS
                                 ▼                          │
                        ┌────────────────┐                  │
                        │ RawJobPost     │◀── raw payloads─┘
                        │ repository     │
                        └────────┬───────┘
                                 │
                                 ▼
                        ┌────────────────┐
                        │ JobNormalizer  │  title/location/roleFamily/
                        │ (pure fn)      │  seniority heuristics
                        └────────┬───────┘
                                 │
                                 ▼
                        ┌────────────────┐
                        │ Job repository │  upsert by (source, externalJobId)
                        │ + lifecycle    │  update lastSeenAt; close missing
                        └────────┬───────┘
                                 │
                                 ▼
                        ┌────────────────┐
                        │ IngestionRun   │  counts, status, duration
                        │ repository     │
                        └────────────────┘
```

### Step-by-step

1. **Start run** — Create `ingestion_runs` row: `status = running`, `companySourceId`, `startedAt`.
2. **Fetch external jobs** — Connector returns `NormalizedExternalJob[]` + `rawByExternalJobId`.
3. **Persist raw** — Insert or upsert `raw_job_posts` (source id + provider job id + JSON payload + `fetchedAt`). Enables reprocessing without re-hitting ATS.
4. **Normalize** — Map each external job to internal fields. Reuse search-layer helpers where sensible (e.g. seniority/role family detection from title) without coupling connector to search scoring.
5. **Map to Company/Job** — `companyId` from `CompanySource`; job row keyed by stable **external job id** (new column, see §8).
6. **Upsert jobs** — Insert new jobs with `firstSeenAt = now`, `lastSeenAt = now`, `status = open`. Update existing: refresh normalized fields, set `lastSeenAt = now`, keep `firstSeenAt` unchanged.
7. **Lifecycle (same run, after upserts)** — Jobs previously open for this source whose `externalJobId` was **not** in the fetch set: increment `missingRunCount` or close after three consecutive successful misses (`JOB_MISSING_RUN_CLOSE_THRESHOLD = 3`); reopen when a closed id reappears.
8. **Finish run** — Update run: `status = success | partial | failed`, counts (`fetched`, `created`, `updated`, `closed`, `errors`), `finishedAt`.

**Search impact:** `GET /search` and `jobRepository.findOpenWithCompany` continue to query `Job` where `status = open`. No change to search route contract; ingested jobs appear automatically once open and normalized.

---

## 6. Normalized external job type (implemented)

Provider-agnostic shape produced by connectors and consumed by the ingestion service. Canonical location today: **`apps/api/src/connectors/types.ts`**.

```typescript
export type NormalizedExternalJob = {
  /** Stable id from ATS (Greenhouse: numeric job id as string). */
  externalJobId: string;
  title: string;
  /** Plain text or HTML; ingestion may strip HTML later. */
  description: string | null;
  location: string | null;
  /** Canonical apply/career URL from ATS. */
  jobUrl: string;
  /** Provider metadata for debugging. */
  provider: AtsProvider;
  /** ISO timestamp from ATS if available. */
  providerUpdatedAt: string | null;
  /** Optional: employment type if parseable from metadata. */
  employmentType: string | null;
};
```

**Mapping to current `Job` model** (`prisma/schema.prisma`):

| `Job` field | Source |
| --- | --- |
| `companyId` | `CompanySource.companyId` |
| `title` | `NormalizedExternalJob.title` |
| `description` | `NormalizedExternalJob.description` |
| `location` | `NormalizedExternalJob.location` |
| `jobUrl` | `NormalizedExternalJob.jobUrl` |
| `roleFamily` | Heuristic from title/description (search taxonomy) |
| `seniority` | Heuristic from title (reuse `parseQueryIntent`-style signals inverted: detect on title) |
| `employmentType` | ATS metadata or null |
| `status` | `open` when seen; `closed` when lifecycle rules fire |
| `firstSeenAt` / `lastSeenAt` | Set by ingestion service, not connector |

**Persistence fields (shipped in schema):**

- `Job.externalJobId` (string, set for ingested rows)
- `Job.companySourceId` (FK, optional for seed-only jobs)
- Unique constraint: `@@unique([companySourceId, externalJobId])`

Seed jobs keep `externalJobId` / `companySourceId` null as demo-only rows alongside ingested open jobs.

---

## 7. Company ATS configuration (`CompanySource`, shipped)

**Fields (Prisma):**

| Field | Purpose |
| --- | --- |
| `id` | cuid primary key |
| `companyId` | FK → `Company` |
| `provider` | `greenhouse` \| `lever` \| `ashby` (string in DB; typed in connectors) |
| `externalId` | Provider board/site slug (e.g. Greenhouse `board_token`) |
| `displayName` | Optional label (“Greenhouse board”) |
| `enabled` | Skip fetch when false |
| `lastSuccessfulRunAt` | For admin UI / health |
| `createdAt` / `updatedAt` | Audit |

**Configuration rules:**

- One company may have **multiple sources** (e.g. Greenhouse + Lever); uniqueness is `(companyId, provider, externalId)`.
- Validate `externalId` with Zod per provider before save.
- **No secrets** for public board APIs; store only the board/site slug or parsed URL token.
- Hard delete/archive UX remains a later follow-up; disable via `enabled` today.

**Company source management (implemented):**

- `GET /companies/:companyId/sources` — list sources for a company (enabled and disabled).
- `GET /companies/:companyId/sources/:sourceId` — get one source; lookup is company-scoped (wrong company → `404`).
- `PATCH /companies/:companyId/sources/:sourceId` — update `enabled` and/or `displayName` only.
- Responses include `id`, `companyId`, `provider`, `externalId`, `displayName`, `enabled`, `lastSuccessfulRunAt`, `createdAt`, `updatedAt`.
- Does not trigger ingestion; use existing ingestion endpoints separately.

**Greenhouse / Lever / Ashby source registration (implemented):**

- `POST /companies/:companyId/sources/register` with body `{ "input": "<board/site token or ATS URL>" }` (provider inferred/validated from input).
- Greenhouse: bare board tokens, `boards.greenhouse.io/{token}` URLs, and `boards-api.greenhouse.io/v1/boards/{token}/jobs` URLs.
- Lever and Ashby: provider-specific URL/slug parsing in their connector modules.
- Validates that the company exists; creates or reuses a row keyed by `(companyId, provider, externalId)`.
- Returns `outcome: "created" | "reused"` plus source fields. Reuse does not mutate `enabled`, `displayName`, or `lastSuccessfulRunAt`.
- Does not trigger ingestion automatically; use existing ingestion endpoints with the returned `id`.

**Source discovery (implemented):**

- `POST /companies/:companyId/source-discoveries/run` — scan company careers URL for ATS links.
- `GET /companies/:companyId/source-discoveries` — list discoveries (optional `status` filter).
- `POST .../:discoveryId/reject` and `POST .../:discoveryId/convert` — review workflow.
- `GET /source-discoveries/actionable`, `POST /source-discoveries/bulk-convert`, `POST /source-discoveries/batch-runs` — batch discovery and bulk conversion.

**Linking companies:**

- Existing seed `Company.slug` remains canonical for search filters.
- Ingestion resolves `companyId` from `CompanySource`, not from ATS company name strings.

---

## 8. Deduplication strategy

**Primary key for upsert:** `(companySourceId, externalJobId)`.

- Greenhouse job `id` is stable across runs.
- Same title reposted as a **new** Greenhouse id → **new** `Job` row (correct for “reposted job” detection later).
- Same `externalJobId` → update existing row, do not insert duplicate.

**Raw payloads:** `raw_job_posts` dedupe by `(companySourceId, externalJobId, ingestionRunId)` or latest-wins per `(companySourceId, externalJobId)` with `fetchedAt`—prefer **append per run** for audit, with retention policy out of scope initially.

**URL-only dedupe** is insufficient (URLs can change); never use `jobUrl` alone as primary key.

**Cross-source dedupe** (same job on Greenhouse and Lever) is out of scope for v1.

---

## 9. Job lifecycle tracking (shipped)

Ingestion owns updating `status`, `firstSeenAt`, `lastSeenAt`, `closedAt`, `missingRunCount`, and `reopenedAt` on `Job`.

| Event | Behavior |
| --- | --- |
| First time `externalJobId` seen | `firstSeenAt = now`, `lastSeenAt = now`, `status = open` |
| Seen again on successful run | Update normalized fields; `lastSeenAt = now`; keep `firstSeenAt` |
| Not seen on successful run | `missingRunCount++`; after **`JOB_MISSING_RUN_CLOSE_THRESHOLD = 3`** consecutive successful runs, set `status = closed`, `closedAt = now` |
| Reappears after close | **Reopen** same row when same `externalJobId` returns: `status = open`, clear `closedAt`, reset `missingRunCount`, set `reopenedAt`, refresh `lastSeenAt` |

**Implemented behavior:**

- Always bump `lastSeenAt` for fetched ids on successful runs.
- Conservative closure after three misses; reopen detection when the same `externalJobId` reappears.
- Only `status = open` jobs are searchable.

**Search:** Only `status = open` jobs are searchable (current `findOpenWithCompany` behavior).

---

## 10. Ingestion run logging plan

**`ingestion_runs` table** (per ROADMAP):

| Field | Purpose |
| --- | --- |
| `id` | cuid |
| `companySourceId` | Which source was synced |
| `status` | `running` \| `success` \| `partial` \| `failed` |
| `startedAt` / `finishedAt` | Duration |
| `jobsFetched` | Count from connector |
| `jobsCreated` / `jobsUpdated` / `jobsClosed` | Upsert stats |
| `errorMessage` | Top-level failure summary |
| `triggeredBy` | `manual` \| `scheduled` \| `worker` (string enum) |

**`connector_errors` table** (optional detail per run):

| Field | Purpose |
| --- | --- |
| `ingestionRunId` | FK |
| `code` | e.g. `HTTP_429`, `PARSE_ERROR` |
| `message` | Human-readable |
| `retryable` | boolean |
| `rawContext` | JSON snippet (no secrets) |

**Observability (implemented):**

- `GET /ingestion/sources/:companySourceId/runs`, `GET /ingestion/runs/:ingestionRunId` with connector errors
- `GET /ingestion/source-health` — provider rollups, needs-attention, open jobs, recent connector errors (admin)
- `/admin/ingestion` UI — source health overview, run history, investigate flow
- `pnpm --filter @rolesignal/api ingestion:report` — internal metrics report CLI (outputs under `.tmp/ingestion-eval`, gitignored)

---

## 11. Error handling and retry strategy

### Error categories

| Type | Examples | Handling |
| --- | --- | --- |
| **Retryable** | HTTP 429, 502, 503, network timeout | Retry with backoff (worker/job level) |
| **Non-retryable** | HTTP 404 board, 401 (should not occur on public board), invalid config | Mark run `failed`; record `connector_errors`; do not retry blindly |
| **Partial** | Some jobs parse; one payload malformed | Run `partial`; persist successes; log per-job errors |

### Principles

- Fail the run explicitly; never silent empty success on HTTP errors.
- Connector throws `ConnectorError`; service catches and maps to run status.
- **Idempotent upserts** make retries safe.

### Retry (BullMQ worker, shipped)

- Max 3 attempts, exponential backoff (e.g. 5s, 30s, 2m).
- Do not retry non-retryable errors.
- Manual `POST /ingestion/sources/:companySourceId/run` bypasses the queue for local/admin sync; `POST .../enqueue` uses BullMQ.

### Rate limiting

- Respect Greenhouse public API; single board fetch is one request (+ optional detail fetches batched conservatively).
- MVP: fetch list endpoint only; skip per-job detail calls unless description missing from list payload.

---

## 12. Testing plan

| Layer | What to test | Tool |
| --- | --- | --- |
| **Connector unit** | Parse fixture JSON → `NormalizedExternalJob[]`; config validation | Vitest + checked-in `fixtures/greenhouse/jobs.json` |
| **Connector HTTP** | Mock `fetch` / nock for 200, 404, 429 | Vitest |
| **Normalizer** | Title → `roleFamily` / `seniority` heuristics | Vitest (shared with search test patterns) |
| **Ingestion service** | Mock connector + repositories; assert upsert + run stats | Vitest with injected deps |
| **Repository integration** | Optional: test DB upsert unique constraint | Vitest + test DB or Prisma transaction rollbacks |
| **API route** | `POST` trigger returns 202 + run id | Supertest (mirror `search.routes.test.ts`) |
| **E2E** | Optional later: one real board token in CI secret | Manual / nightly only |

**Fixtures:** Store sanitized Greenhouse list responses under `apps/api/src/connectors/greenhouse/__fixtures__/`.

**No live network in unit tests.**

---

## 13. Worker / BullMQ / Redis (implemented)

**Current state:**

- `docker-compose.yml` runs Redis on `6379`.
- `apps/worker` consumes BullMQ `ingest-company-source` jobs via `@rolesignal/ingestion-queue`.
- `apps/api` enqueues via `POST /ingestion/sources/:companySourceId/enqueue` and batch endpoints.
- Opt-in schedulers: `INGESTION_SCHEDULER_ENABLED`, `SAVED_SEARCH_CHECK_SCHEDULER_ENABLED` (see root `.env.example` and `apps/worker/README.md`).

**Architecture:**

```text
API or cron → enqueue IngestionJob(companySourceId)
           → Redis (BullMQ)
           → apps/worker consumer
           → IngestionService.run(companySourceId)  // shared logic with manual trigger
           → PostgreSQL
```

**Current worker jobs (shipped):**

1. **`ingest-company-source`** — payload `{ companySourceId, triggeredBy? }`; API enqueues via `packages/ingestion-queue`.
2. **`run-source-discovery-batch`** — payload `{ runId, triggeredBy? }` for admin batch discovery.
3. **Concurrency:** prefer one active ingest per `companySourceId` (job id dedupe) to avoid parallel double-writes.
4. **Scheduled ingestion:** opt-in env `INGESTION_SCHEDULER_ENABLED=true` (interval via `INGESTION_SCHEDULER_INTERVAL_MS`); not a public cron HTTP route.
5. **Shared orchestration:** worker processors call into API-side ingestion / discovery services; queue contracts live in `packages/ingestion-queue`.

**Environment:** `REDIS_URL=redis://localhost:6379` (document in `.env.example`).

---

## 14. Out of scope / deferred

- Cross-source job deduplication (same role on multiple ATS sources).
- Workday, LinkedIn, scraping non-ATS career pages.
- Full-text search / embeddings on descriptions (search uses deterministic ranking on normalized fields).
- Raw payload retention GC, S3 archival.
- Multi-region rate-limit coordination.
- Production deployment and hosted multi-tenant operations.
- Email/push alerts for new matches (in-app saved-search alert state exists separately).
- Full RBAC; admin remains `ADMIN_EMAILS` allowlist.

---

## 15. Suggested PR sequence (historical — completed)

The sequence below guided initial delivery. All items through lifecycle, worker, admin, discovery, source health, and metrics reporting are **shipped** on `main`.

Small, reviewable PRs in dependency order (historical):

| # | PR focus | Delivers |
| --- | --- | --- |
| 1 | **Prisma: ingestion schema** | `CompanySource`, `RawJobPost`, `IngestionRun`, `ConnectorError`; `Job.externalJobId`, `Job.companySourceId`, unique index |
| 2 | **Shared types + connector skeleton** | `NormalizedExternalJob`, `AtsConnector`, `getConnector`, Greenhouse client with fixtures tests (no DB) |
| 3 | **Repositories + ingestion service** | Raw upsert, job upsert, run logging; unit tests with mocks |
| 4 | **Greenhouse connector complete** | Real fetch + mapping; fixture-based tests |
| 5 | **Manual ingestion API** | `POST /ingestion/sources/:id/run` (or company-scoped); Supertest |
| 6 | **Seed / config** | 1–3 real `CompanySource` rows; optional separate from fictional demo companies |
| 7 | **Job normalizer heuristics** | `roleFamily` / `seniority` from title; tests tied to search taxonomy |
| 8 | **BullMQ worker** | Queue producer in API, consumer in `apps/worker`, retry policy |
| 9 | **Lifecycle closure** | `missingRunCount`, `closedAt`, close after N misses |
| 10 | **Admin / status endpoints** | Last run, error list, basic UI or curl docs |

**Greenhouse connector skeleton (PR 2)** should be implementable immediately after PR 1: `greenhouse.connector.ts`, `validateConfig`, `fetchJobs` returning typed results from fixtures, zero database writes.

---

## Appendix A: Greenhouse mapping notes

| Greenhouse field | `NormalizedExternalJob` |
| --- | --- |
| `id` | `externalJobId` (string) |
| `title` | `title` |
| `content` or `metadata` description | `description` (confirm from list vs detail response in implementation) |
| `location.name` or combined | `location` |
| `absolute_url` | `jobUrl` |
| `updated_at` | `providerUpdatedAt` |

Board token example: company careers URL often contains `boards.greenhouse.io/{board_token}`.

---

## Appendix B: Alignment checklist

| Document / code | Alignment |
| --- | --- |
| `AGENTS.md` | Connectors do not touch DB; services orchestrate |
| `docs/ARCHITECTURE.md` | Ingestion flow and layer names |
| `docs/ROADMAP.md` Phase 2–3 | Tables and lifecycle |
| `prisma/schema.prisma` | Extends `Job`; adds source/raw/run models |
| `job.repository.ts` | Continues `status: "open"` filter for search |
| `apps/worker` | Consumer only after service exists |

---

## Appendix C: Open questions (mostly resolved; leftovers)

| Question | Resolution / current state |
| --- | --- |
| **HTML descriptions** | Raw payloads stay in `raw_job_posts`; normalized `Job.description` is connector/normalizer output (further HTML stripping remains optional polish). |
| **Seed coexistence** | **Hybrid corpus shipped:** fictional seed jobs without `companySourceId` plus ingested open jobs. |
| **Package boundary** | Queue contracts in `packages/ingestion-queue`; connector types remain under `apps/api/src/connectors/` for now. |
| **List vs detail fetch** | Greenhouse list fetch is the primary path; optional detail fetch only when list payload lacks description content. |

Further normalization confidence work is tracked in [ROADMAP.md](ROADMAP.md), not as an open ingestion-blocker.
