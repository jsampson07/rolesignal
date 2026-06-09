# RoleSignal Demo Guide

Practical walkthrough for local demos. For setup commands and env vars (`JWT_SECRET`, `ADMIN_EMAILS`, etc.), see [README.md](../README.md).

**Prerequisites:** API and web running (`pnpm --filter @rolesignal/api dev` and `pnpm --filter @rolesignal/web dev`, or root `pnpm dev` with Redis up).

---

## Demo A: Public search and match explanations

1. Open `http://localhost:5173` without signing in.
2. Optionally filter by one or more companies in the company selector (`GET /companies` is public).
3. Run a demo query, for example `entry level software engineer`.
4. Review compact result cards: score, matched signals, penalties, and experience badge when present.
5. Open a result in the job detail drawer. Inspect role metadata, lifecycle timestamps, experience requirement fields, and the match explanation.
6. In the **Saved searches** panel, confirm the sign-in prompt: logged-out users cannot save or check searches.

| Query | What to expect |
| --- | --- |
| `entry level software engineer` | Entry-level SWE titles rank above senior, management, sales, and unrelated roles. |
| `new grad software engineer` | New grad / university / early career titles near the top. |
| `senior software engineer` | Senior IC titles above entry-level SWE. |
| `sales engineer` | Pre-sales titles above generic SWE. |
| `backend engineer` | Backend/platform titles above unrelated roles. |
| `astronaut surgeon` | Empty results under the relevance cutoff. |

---

## Demo B: Auth and per-user saved searches

1. Click **Register** (or **Sign in** if you already have an account).
2. Create an account with email and password (minimum 8 characters).
3. After login, the nav shows your email and **Log out**. Saved searches load for your account only.
4. Run a search, then **Save search** to persist the current query and company filter.
5. **Click the saved search row** (apply) to reload that query — normal `GET /search`, no persisted run.
6. Click **Check for new matches** — `POST /saved-searches/:id/runs` creates run/match rows and reloads results. Jobs in `newMatchJobIds` show a **New match** badge.
7. Run **Check** again with the same open jobs — `newMatchCount` should be 0 unless new jobs appeared (e.g. after ingestion).

**First check:** All current matches are typically marked new (no prior run to diff against).

**Cross-user isolation:** A second user does not see the first user's saved searches. API access to another user's id returns `404`.

---

## Demo C: Edit saved searches and criteria freshness

1. While signed in, click **Edit** on a saved search.
2. Change the name, role query, and/or target companies, then **Save** (one action persists all changed fields).
3. The panel shows **Updated since last check** — criteria differ from the latest checked run. Prior new-match/check status is suppressed until you check again.
4. Click **Check for new matches** — the freshness warning clears and check status reflects the new criteria.

---

## Demo D: Admin-gated ingestion (optional)

Set `ADMIN_EMAILS` in `.env` to include the demo account's email (comma-separated, normalized). Restart the API after changing env vars.

**Non-admin or logged-out:**

- `/admin/ingestion` redirects to login or shows access denied.
- The **Ingestion admin** nav link is hidden unless `isAdmin` is true.

**Admin user:**

1. Sign in with an allowlisted email.
2. Open **Ingestion admin** (`/admin/ingestion`).
3. Create or select a company.
4. Register an ATS source — **Greenhouse**, **Lever**, or **Ashby** with a board/site slug or URL.
5. Enable the source and **enqueue** ingestion (requires Redis and the worker).
6. Watch the runs table; open a run in the detail drawer for counts and connector errors.
7. After a successful sync, new jobs appear in search alongside seeded data.

Seed output includes a **Stripe Greenhouse** `companySourceId` for curl-based sync. Admin session cookie required:

```bash
pnpm --filter @rolesignal/worker dev   # separate terminal, Redis required
curl -s -X POST "http://localhost:4000/ingestion/sources/<companySourceId>/enqueue" \
  -H "Content-Type: application/json" \
  -d '{}' \
  --cookie "rolesignal_session=<token>"
```

---

## What this demo does not show

- Automated alerts, email, or scheduled saved-search checks
- Check quotas, subscriptions, or production hosting
- Database-stored admin roles or admin-management UI

See [docs/ROADMAP.md](ROADMAP.md) for remaining future work.
