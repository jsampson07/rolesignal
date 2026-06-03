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

## Enqueue a test job (local only)

After seeding, note the Stripe `companySourceId` printed by `pnpm db:seed`. With the worker running in another terminal:

```bash
pnpm --filter @rolesignal/worker dev-enqueue -- <companySourceId>
```

Then verify the ingestion run:

```bash
curl -s "http://localhost:4000/ingestion/runs/<ingestionRunId>"
```

The manual API endpoint is unchanged and still runs ingestion synchronously:

```bash
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/run"
```

## Tests

```bash
pnpm --filter @rolesignal/worker test
```

Processor tests mock the ingestion service and do not require Redis.
