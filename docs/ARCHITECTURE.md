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

```text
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
```

## Main Apps and Packages

```text
apps/api
  Express API server

apps/web
  React frontend

apps/worker
  Background worker process for ingestion and scheduled jobs

packages/shared
  Shared TypeScript types and utilities

prisma
  Prisma schema and migrations

docs
  Project documentation and architecture notes
```

## Backend Layering

The API should use this separation:

- routes: HTTP request/response handling only
- services: business logic
- repositories: database access
- connectors: external ATS fetching and normalization
- search: matching, scoring, explanations
- worker: background jobs and scheduled ingestion

## Ingestion Flow

```text
Company source
  → scheduled ingestion job
  → ATS connector fetches jobs
  → raw job post is stored
  → normalized job is upserted
  → job lifecycle fields are updated
  → ingestion run is recorded
```

## Matching Flow

```text
User query
  → normalize text
  → detect role family
  → detect seniority intent
  → expand synonyms
  → apply negative filters
  → score candidate jobs
  → generate match explanation
```
