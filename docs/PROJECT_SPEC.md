# RoleSignal Project Spec

## One-Sentence Description

RoleSignal is a company-focused job intelligence platform that ingests public job postings from ATS sources, normalizes inconsistent job data, ranks roles against user intent with explainable deterministic matching, and helps users track new matches at target companies.

## Problem

Company career pages often have inconsistent job titles and weak filters.

A user searching for "Entry Level Software Engineer" may need to manually check titles like:

- Software Engineer I
- New Grad Software Engineer
- Early Career Software Engineer
- University Graduate Software Engineer
- Associate Software Engineer
- Junior Backend Engineer
- SWE, Campus

At the same time, the user wants to avoid irrelevant roles like:

- Senior Software Engineer
- Staff Engineer
- Principal Engineer
- Engineering Manager
- Sales Engineer (unless explicitly requested)

Specialization makes this harder: a "Frontend Software Engineer" query should not be flooded by generic SWE or unrelated DevOps titles.

## Target User

A job seeker who has specific companies they care about and wants a focused way to discover relevant roles at those companies.

## Core Value

"I want to work at these specific companies. Show me only the roles related to my target role, even when company career pages use inconsistent titles, bad filters, or awkward ATS search systems—and explain why each result matched."

## MVP Features (original sketch)

- Company watchlist
- Company source setup
- Seeded jobs first
- Search UI
- Role matching/ranking engine
- Match explanations
- PostgreSQL schema
- Express API
- Greenhouse connector
- Raw job storage
- Normalized job storage
- Basic ingestion run logging
- Basic admin/debug view
- Docker Compose local environment
- README with architecture and screenshots

## Implementation status

As of `main`, the repo exceeds the original MVP sketch while remaining **local/dev/demo-ready** and **portfolio/interview-ready**—not production-deployed.

### Implemented

| Area | Status |
| --- | --- |
| **Search** | Public paginated search; company slug filtering; role-family, seniority, and specialization intent; experience extraction and alignment; match tiers and Direct/Related/Broader grouping; fallback messaging; job detail drawer explanations |
| **Search performance** | Postgres candidate generation for default paginated search; full-corpus path for saved searches |
| **Evaluation** | Search audit harness, labeled benchmark, search perf benchmark, ingestion metrics report |
| **Auth** | Register/login/logout; JWT httpOnly cookie sessions; `GET /auth/me`; frontend auth state |
| **Saved searches** | Per-user CRUD; apply vs check; persisted runs/matches; new-match badges; edit + criteria freshness; in-app notification bell and acknowledge state |
| **Applied jobs** | Mark-as-applied (`POST /applied-jobs`); search UI return prompt; authenticated search excludes applied job IDs (list/unmark deferred) |
| **ATS ingestion** | Greenhouse, Lever, Ashby; manual sync, async worker ingestion, batch enqueue, opt-in scheduled sync |
| **Lifecycle** | first/last seen, missing run count, closure, reopen |
| **Admin** | `ADMIN_EMAILS` allowlist; `/admin/ingestion` for companies, sources, discovery, bulk convert, source health, runs |
| **Source discovery** | Per-company discovery, review, convert, batch discovery, bulk convert |
| **Worker** | BullMQ ingestion consumer; opt-in scheduled ingestion and saved-search checks |

### In progress / next (planned branches)

Ordered for seeker-facing value and measurable before/after evidence—see [ROADMAP.md](ROADMAP.md) for full measurement tables.

| Branch | Goal |
| --- | --- |
| `feat/search-live-label-coverage` | Expand sparse live relevance labels so live audit metrics are attributable |
| `feat/search-relevance-live-corpus` | Ranking fixes on the ingested corpus, proven with audit deltas |
| `feat/search-perf-at-scale` | Improve interactive search latency on multi-thousand-job corpora |
| `feat/applied-jobs-management` | List/unmark applied jobs to complete the applied-job loop |
| `feat/saved-search-check-summary-api` | Dedicated latest-check summary for clearer seeker UX |
| `feat/job-taxonomy-normalization-confidence` | Improve taxonomy/normalization confidence for safer ranking and future deduplication |

### Deferred

| Item | Notes |
| --- | --- |
| Production deployment / hosting | Intentionally local-first for portfolio scope |
| Email or push alerts | In-app alert state only today |
| Applied-job list / unmark | Mark + search exclusion shipped; management UI deferred |
| User-facing scheduled alerting product | Worker scheduler is opt-in env behavior |
| Cross-source deduplication | Deferred until taxonomy confidence improves |
| Saved-search workflow redesign | Current flow works; larger UX pass later |
| Screenshots / demo video / hosted demo | Phase 6 polish |
| PostgreSQL full-text / `pg_trgm` / embeddings | Phase 5 stretch; deterministic path shipped first |
| Full RBAC / DB-stored admin roles | `ADMIN_EMAILS` allowlist only |
| Check quotas, subscriptions, billing | Out of scope |

Deferred items and roadmap ordering are tracked in [ROADMAP.md](ROADMAP.md).

## Out of Scope for MVP

- Workday scraping
- Resume tailoring
- Auto-applying to jobs (marking a job as applied for search exclusion is in-product; submitting applications to ATS sites is out of scope)
- Payments
- Chrome extension
- Mobile app
- Full AI chatbot
- Multi-tenant enterprise admin
- Every ATS connector
- Full semantic embedding search
- Salary prediction
- Subscriptions, quotas, or billing for saved-search checks
- Email or push alerts (in-app state may exist; outbound delivery deferred)

## Positioning for readers

RoleSignal is a **search/ingestion/relevance-engine project** with measurable internal evaluation (audit harness, labeled benchmark, performance baseline, ingestion metrics)—not a toy CRUD demo. Claims should stay grounded in what the repo actually implements locally.
