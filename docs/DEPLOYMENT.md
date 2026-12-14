# EasyLang production deployment

Last verified: 2026-12-14.

## Public URLs

| Component | URL |
| --- | --- |
| Web application | https://easylang-activity-monitoring.vercel.app |
| Railway API | https://backend-production-c56a560a.up.railway.app |
| API health | https://backend-production-c56a560a.up.railway.app/actuator/health |
| Railway project | `easylang-activity-monitoring` |
| Vercel project | `easylang-activity-monitoring` |

## Topology

```text
Browser
  -> https://easylang-activity-monitoring.vercel.app
       /api/* rewritten to the Railway API (same browser origin)
  -> Spring Boot on Railway
       -> Railway PostgreSQL 18 (private network)
       -> Railway volume /data/easylang-documents (review documents)
```

The Vercel rewrite keeps browser API calls same-origin, so the `HttpOnly` login
cookie and the `EASYLANG_XSRF_TOKEN` CSRF cookie work without cross-site cookie
settings. Spring Security still enforces every role rule on the backend.

## Railway configuration

The backend service uses `backend/Dockerfile` with `rootDirectory=backend`.
Production variables (values are not stored in Git):

| Variable | Purpose |
| --- | --- |
| `SPRING_PROFILES_ACTIVE=prod` | Disables `DemoDataConfig` entirely |
| `SEED_DEMO_USERS=false` | Explicitly disables demo users |
| `APP_SEED_DEMO_PORTFOLIO=false` | Explicitly disables the demo portfolio |
| `APP_BOOTSTRAP_ENABLED=false` | Bootstrap is disabled after initial account creation |
| `APP_BOOTSTRAP_MANAGER_EMAIL` / `_NAME` | Original Project Manager identity; bootstrap password cleared |
| `APP_BOOTSTRAP_EDITOR_EMAIL` / `_NAME` | Original Chief Editor identity; bootstrap password cleared |
| `APP_BOOTSTRAP_TRANSLATOR_EMAIL` / `_NAME` | Original Translator identity; bootstrap password cleared |
| `JWT_SECRET` | Base64 production signing secret |
| `SECURE_COOKIE=true` | Login cookie is HTTPS-only |
| `ALLOWED_ORIGINS` | Exact Vercel production origins |
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | PostgreSQL connection, referencing the Railway Postgres service |
| `DOCUMENT_STORAGE_ROOT=/data/easylang-documents` | Persistent volume mount |
| `DOCUMENT_STORAGE_MAX_SIZE_BYTES=10485760` | 10 MiB validated upload limit |
| `BUSINESS_ZONE=Asia/Almaty` | Business date boundary |
| `REMINDER_SCHEDULING_ENABLED=true` | In-app reminder scheduling |
| `FORWARD_HEADERS_STRATEGY=framework` | Trusts Railway/Vercel proxy headers for HTTPS |

The `backend-volume` volume is mounted at `/data/easylang-documents`. The
`Postgres` service owns the database volume. Both survive redeploys and
restarts.

## Frontend configuration

`frontend/vercel.json` contains the build settings and the external API
rewrite. `frontend/.gitignore` ignores the local `.vercel` link and `.env*`
files created by the CLI.

## Deploy

Backend, from the repository root (the Railway service has
`rootDirectory=backend`):

```bash
railway up --ci --service backend
```

Frontend:

```bash
cd frontend
vercel deploy --prod --yes
```

Railway runs Flyway migrations on startup. The health check is
`/actuator/health`. Changing `ALLOWED_ORIGINS` to a new frontend domain
triggers a backend restart.

## Showcase data

The live site uses Railway PostgreSQL; Supabase is not part of this deployment.
On 2026-12-10, the production database was filled with a tagged showcase:
eight additional projects, 25 activities, eight additional staff accounts,
assignments, work records, weekly estimates, edit requests, and notifications.
Real PDF review submissions and an editor correction decision were made through
the live API so the review and notification flows have valid document storage.
The SQL portion is additive and repeatable:

```bash
railway connect Postgres --ssh < scripts/seed-production-showcase.sql
```

All 11 account passwords were rotated on 2026-12-10. The current email, role,
and password list is held only in the ignored local credential file under
`.agent-runs/` (mode 0600); it must never be committed. The three initial
bootstrap password variables were cleared, bootstrapping was disabled, and the
JWT signing secret was rotated so old sessions no longer authenticate.

## Production verification (2026-12-14)

`e728ce2` was pushed to `main` and deployed to Railway and Vercel production. Railway applied Flyway V17 and passed its health check. The production upload limit was changed from 20 MiB to 10 MiB (`10485760` bytes). The Vercel production alias returned HTTP 200, the deployed bundle showed `All statuses` and no longer contained the old `Exclude under checking` option, and an authenticated translator login and activity-list request both returned HTTP 200.

The follow-up frontend commit `7fe2dba` was deployed to the Vercel production alias. An authenticated Chrome check confirmed Overview is the active tab, the remaining-pages summary appears once, old lower navigation cards are absent, and Weekly estimate contains one estimate input, one document picker, and the combined send action. The deployed JS asset is `index-BGTSRFDY.js`.

## Production verification (2026-12-10)

- Backend tests: 129 run, 0 failures, 0 errors, 6 PostgreSQL-profile skips.
- Frontend tests: 147/147 passed; lint 0 errors (5 existing fast-refresh warnings); production build passed.
- Flyway applied V1 through V16 to PostgreSQL 18 (Flyway warned that PG 18 is newer than its tested PG 17 range, but all migrations succeeded).
- Production profile active; no demo portfolio or demo users were seeded.
- Bootstrap created exactly the Manager, Chief Editor and Translator accounts.
- Browser checks: login for all three roles, role-specific routes, HttpOnly + Secure auth cookie, no console/page errors.
- API checks through the Vercel domain: CSRF, login, workspaces, cross-role 403s, project/activity creation.
- Document upload through the Vercel proxy returned 200; the PDF downloaded byte-for-byte (821 bytes).
- The uploaded document remained downloadable after a backend restart, proving the Railway volume is persistent.
