# RoleSignal AI Agent Instructions

You are assisting with RoleSignal, a TypeScript full-stack job intelligence platform.

## Project Goal

RoleSignal helps users track target companies and find relevant roles despite inconsistent ATS job titles and weak career-page filters.

The app ingests public job postings from company ATS sources, stores raw payloads, normalizes postings into a canonical PostgreSQL schema, and ranks jobs against user intent using explainable deterministic matching logic.

This is not just a job board. It is a job intelligence system with ingestion, normalization, ranking, lifecycle tracking, observability, and internal evaluation tooling.

RoleSignal is **local/dev/demo-ready** and **portfolio/interview-ready**—not production-deployed unless the repo explicitly documents otherwise.

## Tech Stack

Frontend:
- React
- TypeScript
- Vite
- CSS (global styles; no Material UI)
- React Router
- Zod (where used in API/shared validation)

Backend:
- Node.js
- TypeScript
- Express
- Prisma
- PostgreSQL
- Zod

Workers:
- BullMQ
- Redis

Testing:
- Vitest (primary test runner)
- Supertest
- React Testing Library

Package manager:
- **pnpm** workspaces (`pnpm-workspace.yaml`)

DevOps:
- Docker
- Docker Compose

## Engineering Rules

Do not generate large, unrelated code changes.

Before writing implementation code:
1. Identify which files will change.
2. Explain the intended design briefly.
3. Keep the change limited to the requested task.
4. Prefer typed interfaces and small modules.
5. Do not mix route handlers, business logic, and database access in one file.
6. Do not write connector code that directly writes to the database.
7. Do not silently swallow errors.
8. Add or suggest tests for important logic.

## Architecture Rules

Use this separation:

- routes: HTTP request/response only
- services: business logic
- repositories: Prisma/database access
- connectors: external ATS fetching and source-specific normalization
- search: query parsing, candidate resolution, scoring, match classification, explanations
- worker: BullMQ jobs and scheduled ingestion / saved-search checks

## Matching Rules

The ranking engine should match role intent, not just keywords.

For query "entry level software engineer":
- Match: New Grad Software Engineer
- Match: Software Engineer I
- Match: University Graduate Software Engineer
- Exclude: Senior Software Engineer
- Exclude: Staff Engineer
- Exclude: Engineering Manager
- Exclude: Sales Engineer unless explicitly requested

Specialization queries (frontend, backend, fullstack) should prefer aligned titles over generic or unrelated engineering roles.

Every result should include a match explanation. The product surfaces match tiers and Direct/Related/Broader grouping—do not reduce UX to raw scores only.

## Search performance scope

- **Postgres candidate generation** applies to **default paginated `GET /search`** only.
- **Saved searches** and `pagination.mode: "all"` use the **full open-job corpus** for correctness.
- Do not claim candidate generation speeds up saved-search checks.
- **Title calibration** is a relevance/ranking correctness change; it preserved recent performance—it is not a latency improvement branch.

## Documentation rules

When updating docs:

- Use **pnpm** commands; verify scripts in `package.json` / `apps/api/package.json` before documenting.
- Frame benchmark and audit numbers as **latest local benchmark/report**, not production SLA or deployed observability.
- Regenerate reports with `search:audit`, `search:perf`, and `ingestion:report`; do not treat `.tmp/` outputs as permanent canonical docs (they are gitignored).
- Live audit P@10/MRR must mention **sparse live label** caveats.
- Fixture audit metrics are evaluation-corpus figures—not live production quality.
- Do not claim embeddings, LLM ranking, semantic search, hybrid search, or production deployment unless implemented and evidenced in repo.
- Do not invent test counts; monorepo has over **1,300 tests** (latest local validation: API 1078, web 244, worker 35).
- Keep docs synchronized with actual endpoints in `apps/api/src/routes/` and UI routes in `apps/web/src/App.tsx`.

## AI Usage Rules

Never assume requirements not stated in the task.
Never rewrite the entire project unless asked.
Never add dependencies without explaining why.
Prefer simple, testable code over clever abstractions.
When unsure, ask for clarification or propose 2 options.
Do not overclaim production readiness or ML-based ranking in docs or code comments.

## Useful commands

```bash
pnpm install
pnpm typecheck
pnpm --filter @rolesignal/api test
pnpm --filter @rolesignal/web test
pnpm --filter @rolesignal/worker test
pnpm --filter @rolesignal/api search:audit
pnpm --filter @rolesignal/api search:perf
pnpm --filter @rolesignal/api ingestion:report
```
