# RoleSignal Demo Guide

Practical walkthrough for local demos. For setup commands, see [README.md](../README.md).

**Prerequisites:** API and web running (`pnpm --filter @rolesignal/api dev` and `pnpm --filter @rolesignal/web dev`, or root `pnpm dev` with Redis up).

---

## Demo A: Search and match explanations

1. Open `http://localhost:5173` (Search).
2. Optionally filter by one or more companies in the company selector.
3. Run a demo query, for example `entry level software engineer`.
4. Review compact result cards: score, matched signals, penalties, and experience badge when present.
5. Open a result in the job detail drawer. Inspect role metadata, lifecycle timestamps, experience requirement fields, and the match explanation.

| Query | What to expect |
| --- | --- |
| `entry level software engineer` | Entry-level SWE titles rank above senior, management, sales, and unrelated roles. |
| `new grad software engineer` | New grad / university / early career titles near the top. |
| `senior software engineer` | Senior IC titles above entry-level SWE. |
| `sales engineer` | Pre-sales titles above generic SWE. |
| `backend engineer` | Backend/platform titles above unrelated roles. |
| `astronaut surgeon` | Empty results under the relevance cutoff. |

**API equivalent:**

```bash
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer"
curl -s "http://localhost:4000/search?query=entry%20level%20software%20engineer&companySlugs=lumina-software,harbor-analytics"
```

---

## Demo B: Saved searches and new matches

Saved searches are **global** (no login). Anyone with API access sees the same list.

### Save and apply

1. After searching, use **Save search** to persist the current query and company filter.
2. The saved search appears in the **Saved searches** panel.
3. **Click the saved search row** (apply) to reload that query — this runs a normal `GET /search` and does **not** create a persisted run.

### Check for new matches

1. Click **Check for new matches** on a saved search.
2. The UI calls `POST /saved-searches/:id/runs`, which creates `SavedSearchRun` and `SavedSearchMatch` rows.
3. Results reload with checked-summary copy. Jobs in `newMatchJobIds` show a **New match** badge.
4. The panel shows last-checked status derived from the latest run (`GET /saved-searches/:id/runs`).

**First check:** All current matches are typically marked new (no prior run to diff against).

**Second check:** Run again after the same jobs are still open — `newMatchCount` should be 0 unless new jobs appeared (e.g. after ingestion).

**Non-persistent preview** (API only, not used by the check button):

```bash
curl -s -X POST "http://localhost:4000/saved-searches/<savedSearchId>/run"
```

**Persisted check:**

```bash
curl -s -X POST "http://localhost:4000/saved-searches/<savedSearchId>/runs"
```

---

## Demo C: Ingestion admin (optional)

1. Open `http://localhost:5173/admin/ingestion`.
2. Create or select a company.
3. Register an ATS source — choose **Greenhouse**, **Lever**, or **Ashby** and enter a board/site slug or URL.
4. Enable the source and **enqueue** ingestion (requires Redis and the worker).
5. Watch the runs table; open a run in the detail drawer for counts and connector errors.
6. After a successful sync, new jobs appear in search alongside seeded data.

Seed output includes a **Stripe Greenhouse** `companySourceId` for curl-based sync without the UI.

```bash
pnpm --filter @rolesignal/worker dev   # separate terminal, Redis required
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}'
```

---

## What this demo does not show

- User accounts, per-user saved searches, or access control
- Automated alerts, email, or scheduled saved-search checks
- Check quotas, subscriptions, or production hosting

See [docs/ROADMAP.md](ROADMAP.md) for planned next branches.
