# RoleSignal AI Agent Instructions

You are assisting with RoleSignal, a TypeScript full-stack job intelligence platform.

## Project Goal

RoleSignal helps users track target companies and find relevant roles despite inconsistent ATS job titles and weak career-page filters.

The app ingests public job postings from company ATS sources, stores raw payloads, normalizes postings into a canonical PostgreSQL schema, and ranks jobs against user intent using explainable matching logic.

This is not just a job board. It is a job intelligence system with ingestion, normalization, ranking, lifecycle tracking, and observability.

## Tech Stack

Frontend:
- React
- TypeScript
- Vite
- Material UI or CSS Modules
- TanStack Query
- React Router
- Zod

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
- Jest or Vitest
- Supertest
- React Testing Library
- Optional Playwright later

DevOps:
- Docker
- Docker Compose
- GitHub Actions later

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
- search: query parsing, scoring, role taxonomy, seniority detection, explanations
- worker: BullMQ jobs and scheduled ingestion

## Core MVP

The initial MVP should support:

1. Company CRUD.
2. Company source CRUD.
3. Seeded jobs.
4. Search endpoint.
5. Deterministic role matching.
6. Match explanations.
7. Greenhouse connector.
8. Raw job storage.
9. Normalized job storage.
10. Basic ingestion run logging.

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

Every result should include a match explanation.

## AI Usage Rules

Never assume requirements not stated in the task.
Never rewrite the entire project unless asked.
Never add dependencies without explaining why.
Prefer simple, testable code over clever abstractions.
When unsure, ask for clarification or propose 2 options.
