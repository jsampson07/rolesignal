# RoleSignal Demo Guide

Practical walkthrough for local demos and portfolio/interview presentations. For setup commands and env vars (`JWT_SECRET`, `ADMIN_EMAILS`, etc.), see [README.md](../README.md).

**Prerequisites:** API and web running (`pnpm --filter @rolesignal/api dev` and `pnpm --filter @rolesignal/web dev`, or root `pnpm dev` with Redis up).

**Positioning:** RoleSignal is local/dev/demo-ready and portfolio-ready—not production-deployed. Search is deterministic and explainable, not embeddings or LLM ranking.

---

## Demo A: Public search, match experience, and explanations

**Talk track:** Users care about specific companies, but ATS titles are inconsistent. RoleSignal ranks by role intent and explains each result.

1. Open `http://localhost:5173` without signing in.
2. Optionally filter by one or more companies in the company selector (`GET /companies` is public).
3. Run a demo query, for example `entry level software engineer` or `frontend software engineer`.
4. Review result cards:
   - Match tier badges: **Strong match**, **Good match**, **Possible match**, **Low-confidence match**
   - Section headings when applicable: **Direct matches**, **Related matches**, **Broader matches**
   - Fallback banner when strict specialization matches are sparse (headline + detail from `meta.matchGrouping`)
5. Open a result in the job detail drawer. Inspect role metadata, lifecycle timestamps, experience requirement fields, match tier/category, and the readable match explanation (not raw-score-only presentation).
6. In the **Saved searches** panel, confirm the sign-in prompt: logged-out users cannot save or check searches.

When signed in later, applied jobs are excluded from search results (see Demo D).

| Query | What to expect |
| --- | --- |
| `entry level software engineer` | Entry-level SWE titles rank above senior, management, sales, and unrelated roles. |
| `new grad software engineer` | New grad / university / early career titles near the top. |
| `senior software engineer` | Senior IC titles above entry-level SWE. |
| `frontend software engineer` | Frontend-specialized titles above unrelated DevOps/generic SWE noise (stronger with live ingested corpus). |
| `fullstack software engineer` | Fullstack and aligned SWE titles above generic unrelated listings. |
| `sales engineer` | Pre-sales titles above generic SWE. |
| `backend engineer` | Backend/platform titles above unrelated roles. |
| `astronaut surgeon` | Empty results under the relevance cutoff. |

---

## Demo B: Auth and per-user saved searches

**Talk track:** Saved searches are per-user, persisted, and diffed across checks.

1. Click **Register** (or **Sign in** if you already have an account).
2. Create an account with email and password (minimum 8 characters).
3. After login, the nav shows your email and **Log out**. Saved searches load for your account only.
4. Run a search, then **Save search** to persist the current query and company filter.
5. **Click the saved search row** (apply) to reload that query — normal `GET /search`, no persisted run.
6. Click **Check for new matches** — `POST /saved-searches/:id/runs` creates run/match rows and reloads results. Jobs in `newMatchJobIds` show a **New match** badge.
7. Run **Check** again with the same open jobs — `newMatchCount` should be 0 unless new jobs appeared (e.g. after ingestion).

**First check:** All current matches are typically marked new (no prior run to diff against).

**Cross-user isolation:** A second user does not see the first user's saved searches. API access to another user's id returns `404`.

**Performance note for interviews:** Saved-search checks use **full-corpus search** (`pagination.mode: "all"`) for correctness. They do not use the faster Postgres candidate-generation path used by default paginated search.

---

## Demo C: Saved-search alerts, edit, and criteria freshness

**Talk track:** The app tracks unseen new-match alert state in-product without email or push notifications.

1. After a check that finds new matches, note the **notification bell** in the nav with unseen count.
2. Open the bell menu to see which saved searches have unseen alerts; acknowledge from the menu (`POST /saved-searches/:id/acknowledge-alerts`).
3. Click **Edit** on a saved search.
4. Change the name, role query, and/or target companies, then **Save** (one action persists all changed fields).
5. The panel shows **Updated since last check** — criteria differ from the latest checked run. Prior new-match/check status is suppressed until you check again.
6. Click **Check for new matches** — the freshness warning clears and check status reflects the new criteria.

---

## Demo D: Applied jobs (mark and exclude from search)

**Talk track:** Seekers should not keep rediscovering roles they already applied to. RoleSignal records applied state per user and filters those jobs out of authenticated search.

1. Sign in, run a search, and open a result's external posting (or otherwise navigate away from a job you care about).
2. Return to the search UI. When the **Did you apply?** prompt appears, choose **Yes**.
3. Confirm the job fades out / leaves the result list and a short success toast appears.
4. Re-run the same search while still signed in — the applied job should not resurface.
5. Optional API check: `POST /applied-jobs` with `{ "jobId": "..." }` and the session cookie.

**Limits to call out:** There is no list/unmark surface yet (roadmap: `feat/applied-jobs-management`). Marking is write-once from the current product UX.

---

## Demo E: Admin source health overview

**Talk track:** Ingestion is observable—admins can see which sources need attention before diving into run logs.

Set `ADMIN_EMAILS` in `.env` to include the demo account's email. Restart the API after changing env vars.

**Non-admin or logged-out:**

- `/admin/ingestion` redirects to login or shows access denied.
- The **Ingestion admin** nav link is hidden unless `isAdmin` is true.

**Admin user:**

1. Sign in with an allowlisted email.
2. Open **Ingestion admin** (`/admin/ingestion`).
3. Review the **Source health overview** panel (`GET /ingestion/source-health`):
   - Provider rollups, healthy/stale/failing counts
   - Open job counts and recent connector-error counts
   - **Needs attention** filter and per-source investigate flow
4. Use investigate to jump into source/run context for a problematic source.

---

## Demo F: Source discovery and conversion (optional)

**Talk track:** Admins can discover ATS links from careers pages and convert them into ingestible sources, including bulk workflows.

1. In **Ingestion admin**, select or create a company with a careers URL.
2. Run **source discovery** for the company (`POST /companies/:companyId/source-discoveries/run`).
3. Review discoveries; **reject** or **convert** individual items.
4. Optionally use the **actionable discoveries** queue (`GET /source-discoveries/actionable`) and **bulk convert** (`POST /source-discoveries/bulk-convert`).
5. After conversion, enable the source and enqueue ingestion (requires Redis and worker).

---

## Demo G: Async ingestion (optional)

1. Start the worker: `pnpm --filter @rolesignal/worker dev` (Redis required).
2. Register or select a Greenhouse, Lever, or Ashby source and **enqueue** ingestion.
3. Watch the runs table; open a run in the detail drawer for counts and connector errors.
4. After a successful sync, new jobs appear in search alongside seeded data.

Seed output includes a **Stripe Greenhouse** `companySourceId` for curl-based sync. Admin session cookie required:

```bash
pnpm --filter @rolesignal/worker dev   # separate terminal, Redis required
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}' \
  --cookie "rolesignal_session=<token>"
```

---

## Demo H: Internal evaluation reports (optional appendix)

**Talk track:** Search and ingestion quality are measured with internal CLIs—not implied production observability.

Regenerate local reports (outputs under `.tmp/`, gitignored):

```bash
pnpm --filter @rolesignal/api search:audit -- --mode=live
pnpm --filter @rolesignal/api search:perf -- --iterations=3 --warmup
pnpm --filter @rolesignal/api ingestion:report
```

When presenting metrics:

- **Fixture audit** (P@10, MRR) — controlled evaluation corpus (latest local: P@10 0.44, MRR 1.00)
- **Live audit** — useful regression signal, but **live labels are sparse** (12/16 labeled; latest local P@10 0.30, MRR 0.62)—not final product-quality scores
- **Search perf** — service-level benchmark on paginated candidate-generation path; cite **open-job corpus size** (latest local ~7.6k jobs, multi-second p50). Keep historical ~2k-job candidate-generation wins separate from current large-corpus latency work
- **Saved searches** — full-corpus path; do not claim candidate-generation perf applies to checks

See [README.md](../README.md#measurable-engineering-highlights) for latest local benchmark figures and caveats, and [ROADMAP.md](ROADMAP.md) for the measurement-first next-branch order.

---

## What this demo does not show

- Production hosting or multi-tenant deployment
- Email, push, or subscription alerts
- Full RBAC or database-stored admin roles
- Embeddings, LLM ranking, or semantic search
- Cross-source job deduplication
- User-facing scheduled saved-search product (worker scheduler is opt-in env behavior only)
- Applied-job list / unmark management (mark + search exclusion only)

See [docs/ROADMAP.md](ROADMAP.md) for completed work and the recommended next branch: **`feat/search-live-label-coverage`**.
