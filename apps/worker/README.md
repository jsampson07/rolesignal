# Ingestion worker

Background BullMQ consumer for company-source ingestion jobs. This app does **not** start the Express API or HTTP server. It imports only `@rolesignal/api/ingestion` (the ingestion service layer).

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
