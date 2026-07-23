# Ingestion worker

Background BullMQ consumer for company-source ingestion jobs. This app does **not** start the Express API or HTTP server. It imports `@rolesignal/api/ingestion` (ingestion service), `@rolesignal/api/saved-searches` (persistent saved-search checks), and `@rolesignal/api/repositories` (enabled company sources and saved-search data access).

## Prerequisites

- Root `.env` with `DATABASE_URL` and `REDIS_URL` (see repo `.env.example`)
- PostgreSQL and **Redis** running locally

```bash
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

## Redis requirement

The worker connects to Redis on startup. If Redis is not running, the process will log connection errors and fail to process jobs.

`pnpm dev` at the repo root starts **all** workspace dev scripts in parallel, including this worker. That means Redis should be running whenever you use root `pnpm dev`, not only when you intentionally work on ingestion.

To run API + web without the worker, start those apps individually:

```bash
pnpm --filter @rolesignal/api dev
pnpm --filter @rolesignal/web dev
```

## Run the worker

From the repo root:

```bash
pnpm --filter @rolesignal/worker dev
```

Scheduled ingestion is **opt-in**. Root `pnpm dev` does not enqueue periodic jobs unless you explicitly set `INGESTION_SCHEDULER_ENABLED=true` in `.env` or the shell environment.

## Scheduled saved-search checks (opt-in)

The worker can periodically run persisted saved-search checks for all user-owned saved searches (`userId IS NOT NULL`). Checks reuse the same persistent run/new-match logic as manual `POST /saved-searches/:id/runs`.

Environment variables (see root `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `SAVED_SEARCH_CHECK_SCHEDULER_ENABLED` | `false` | Set to `true` to enable the scheduler |
| `SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS` | `3600000` (1 hour) | Tick interval in milliseconds (minimum `60000`) |
| `SAVED_SEARCH_CHECK_COOLDOWN_MS` | same as interval | Skip a saved search if its latest run finished/started within this window |

Example local test with a 1-minute interval:

```bash
SAVED_SEARCH_CHECK_SCHEDULER_ENABLED=true \
SAVED_SEARCH_CHECK_SCHEDULER_INTERVAL_MS=60000 \
pnpm --filter @rolesignal/worker dev
```

Watch worker logs for `[saved-search-scheduler]` lines. Poll run history via the API:

```bash
curl -s -b "rolesignal_session=<token>" "http://localhost:4000/saved-searches/<savedSearchId>/runs"
```

Scheduler ticks run sequentially per saved search, do not overlap with an in-flight tick, and skip recently checked searches using the cooldown window. Manual and scheduled runs are not distinguished in the database.

**Known limitation:** concurrent manual and scheduled checks for the same saved search are not fully serialized across processes. Cooldown and sequential ticks reduce overlap, but a manual check and a scheduled tick can still race briefly.

### Run one scheduled-check tick locally (CLI)

```bash
pnpm --filter @rolesignal/worker dev-saved-search-checks
```

This executes a single scheduler tick and exits. It uses the same cooldown settings as the scheduler (`SAVED_SEARCH_CHECK_COOLDOWN_MS`, defaulting to the interval). Set `SAVED_SEARCH_CHECK_COOLDOWN_MS=0` to force checks for all eligible saved searches.

## Scheduled ingestion (opt-in)

The worker can periodically enqueue ingestion jobs for all enabled `CompanySource` records. Jobs use `triggeredBy: "scheduled"` and are processed by the same BullMQ worker as manual/API enqueue jobs.

Environment variables (see root `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `INGESTION_SCHEDULER_ENABLED` | `false` | Set to `true` to enable the scheduler |
| `INGESTION_SCHEDULER_INTERVAL_MS` | `3600000` (1 hour) | Tick interval in milliseconds (minimum `60000`) |

Example local test with a 1-minute interval:

```bash
INGESTION_SCHEDULER_ENABLED=true \
INGESTION_SCHEDULER_INTERVAL_MS=60000 \
pnpm --filter @rolesignal/worker dev
```

Watch worker logs for `[scheduler]` lines and completed ingestion runs. Poll run status via the API:

```bash
curl -s "http://localhost:4000/ingestion/sources/<companySourceId>/runs"
```

Invalid or sub-minimum interval values fall back to the default with a warning. Scheduler ticks do not overlap: if a tick is still running when the next interval fires, that interval is skipped.

## Async ingestion via API + worker

After seeding, note a `companySourceId` printed by `pnpm db:seed`. Start the API and worker in separate terminals (Redis must be running):

```bash
pnpm --filter @rolesignal/api dev
pnpm --filter @rolesignal/worker dev
```

Enqueue ingestion asynchronously (returns immediately with queue metadata; the worker creates the ingestion run when it processes the job):

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}'
```

Expect HTTP `202` with `jobId`, `queueName`, and `triggeredBy` (default `api-enqueue`). Watch the worker logs for `run=<ingestionRunId>`, then poll status:

```bash
curl -s "http://localhost:4000/ingestion/runs/<ingestionRunId>"
```

If Redis is down, the enqueue endpoint returns `503` with a clear error. The synchronous manual endpoint still works without Redis:

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/run"
```

## Enqueue a test job via CLI (local only)

With the worker running in another terminal:

```bash
pnpm --filter @rolesignal/worker dev-enqueue -- <companySourceId>
```

This uses the same BullMQ queue as `POST /ingestion/sources/:companySourceId/enqueue`, with `triggeredBy: "dev-enqueue"`.

## Tests

```bash
pnpm --filter @rolesignal/worker test
```

Processor tests mock the ingestion service and do not require Redis.
