# RoleSignal Architecture

## High-Level Architecture

RoleSignal is a TypeScript monorepo with:

- React + TypeScript frontend
- Node.js + Express API
- PostgreSQL database
- Prisma ORM
- Redis queue backend
- BullMQ worker process
- Shared TypeScript package

## System Diagram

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
  ↓
ATS Connectors
  ↓
PostgreSQL

## Main Apps and Packages

apps/api
  Express API server (search, auth, saved searches, ingestion, companies)

apps/web
  React frontend (search, auth, saved searches, admin-gated ingestion admin)

apps/worker
  Background worker process for ingestion and scheduled jobs

packages/shared
  Shared TypeScript types and utilities

prisma
  Prisma schema and migrations

docs
  Project documentation and architecture notes

## Backend Layering

The API should use this separation:

- routes: HTTP request/response handling only
- services: business logic
- repositories: database access
- connectors: external ATS fetching and normalization
- search: matching, scoring, explanations
- worker: background jobs and scheduled ingestion

## Auth and sessions

- **User model** — `User` stores `email` and `passwordHash`; no admin column in the database.
- **Sessions** — Register/login issue a JWT stored in an httpOnly cookie (`rolesignal_session`). `requireAuth` middleware attaches `userId` from the cookie; `optionalAuth` allows anonymous access where needed.
- **Admin gate** — `isAdmin` on user responses is computed at runtime from normalized membership in the `ADMIN_EMAILS` env allowlist (`apps/api/src/lib/admin.ts`). `requireAdmin` middleware checks auth plus allowlist before ingestion and source-management routes.
- **Public read paths** — `GET /search`, `GET /jobs`, and `GET /companies` do not require auth so logged-out users can search and filter by company.

## Ingestion Flow

Company source (Greenhouse, Lever, or Ashby)
  → manual sync, async enqueue, or opt-in scheduled job (admin-authenticated API)
  → ATS connector fetches jobs
  → raw job post is stored
  → normalized job is upserted (including experience requirement fields)
  → job lifecycle fields are updated
  → ingestion run is recorded

Ingestion admin UI (`/admin/ingestion`) calls the same REST endpoints with session cookies. Company create and all `/companies/:id/sources*` and `/ingestion/*` routes use `requireAdmin`.

## Matching Flow

User query
  → normalize text
  → detect role family
  → detect seniority intent
  → expand synonyms
  → apply negative filters
  → score candidate jobs (including experience alignment for entry/new-grad intent)
  → generate match explanation

Search is public; no session required.

## Saved Search Flow

Authenticated user (session cookie required on all `/saved-searches*` routes)
  → saved searches scoped by `SavedSearch.userId`
  → cross-user id access returns 404
  → API responses omit `userId`

**Apply** — click saved search row → `GET /search` only (no persisted run).

**Check for new matches**
  → POST /saved-searches/:id/runs
  → run saved search query against open jobs
  → persist SavedSearchRun and SavedSearchMatch rows
  → diff job IDs against prior run to compute newMatchJobIds
  → return search results plus run/match metadata

**Edit** — PATCH name, query, and/or companySlugs. Frontend compares current criteria to latest run query/slugs; shows **Updated since last check** and suppresses stale new-match status until the user checks again.

POST /saved-searches/:id/run is a non-persistent preview endpoint (no run rows).

## Frontend auth and gating

- **AuthContext** — Loads `GET /auth/me` on mount; exposes `user`, `isLoading`, `login`, `register`, `logout`. API clients send credentials (`credentials: 'include'`) so cookies flow on auth, saved-search, and admin calls.
- **Saved searches UI** — Logged-out users see a sign-in prompt; authenticated users get full save/apply/check/edit/delete.
- **Admin route** — `AdminRoute` wraps `/admin/ingestion`: redirects anonymous users to login; shows access denied for signed-in non-admins. Nav shows **Ingestion admin** only when `user.isAdmin === true`.
