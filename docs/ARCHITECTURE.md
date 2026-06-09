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
  ↓ REST/JSON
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
  Express API server

apps/web
  React frontend (search, saved searches, ingestion admin)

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

## Ingestion Flow

Company source (Greenhouse, Lever, or Ashby)
  → manual sync, async enqueue, or opt-in scheduled job
  → ATS connector fetches jobs
  → raw job post is stored
  → normalized job is upserted (including experience requirement fields)
  → job lifecycle fields are updated
  → ingestion run is recorded

Ingestion admin UI (`/admin/ingestion`) uses the same REST endpoints for company/source management, enqueue, and run visibility.

## Matching Flow

User query
  → normalize text
  → detect role family
  → detect seniority intent
  → expand synonyms
  → apply negative filters
  → score candidate jobs (including experience alignment for entry/new-grad intent)
  → generate match explanation

## Saved Search Check Flow

User clicks "Check for new matches"
  → POST /saved-searches/:id/runs
  → run saved search query against open jobs
  → persist SavedSearchRun and SavedSearchMatch rows
  → diff job IDs against prior run to compute newMatchJobIds
  → return search results plus run/match metadata

Clicking a saved search row (apply) runs GET /search only — no persisted run.

POST /saved-searches/:id/run is a non-persistent preview endpoint (no run rows).

Saved searches are global today; per-user ownership requires auth (see ROADMAP).
