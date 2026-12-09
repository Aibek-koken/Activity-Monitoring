# EasyLang Baseline Report

Audit date: 2026-12-08 (Asia/Almaty)
Repository: `https://github.com/Aibek-koken/Activity-Monitoring`
Working tree: `/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj`

## 1. Version control baseline

| Item | Value |
| --- | --- |
| Branch | `main` |
| HEAD commit | `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` |
| HEAD subject | `docs: record branch sync audit` (2026-12-06 22:36:28 +0500) |
| Remote | `git@github.com:Aibek-koken/Activity-Monitoring.git` |
| `origin/main` | Two commits ahead: `5cac5f0` (merge PR #6) and `8fc39c5` (Add project files) |
| Local changes before Stage 2 | `M docs/STATE.md` (pre-existing, preserved); `?? final-delivery/`; `?? opencode.json` |
| Worktrees / stashes | Older worktrees and a stash exist outside this checkout; they were not applied. |

The remote is **not** fast-forwarded into this checkout. The two remote commits change seven files and include a
3,314-line deletion from `frontend/src/styles.css` plus `PREVIEW.html`, `PREVIEW.svg`, `README.txt`, one backend
test and a large rewrite of `ProjectManagerProgressPage.tsx`. Merging without owner review would regress the
current visual system. This divergence is a baseline risk, not a product failure. The audited code is the local
`main` commit above plus the Stage 2 changes listed in `../reports/IMPLEMENTATION_CHANGELOG.md`.

## 2. Runtime and tool versions

| Tool | Version |
| --- | --- |
| Java | OpenJDK 17.0.17 |
| Maven | 3.9.11 |
| Spring Boot | 3.5.6 (pom parent) |
| Node.js | v22.22.0 |
| npm | 10.9.4 |
| React | 19.1.1 |
| TypeScript | 5.9.2 |
| Vite | 7.3.6 |
| PostgreSQL | 17.11 (Compose, host port 55432) |
| Docker Engine | 28.5.2 |
| Flyway | 15 migrations through V15 |
| Playwright | 1.63.0, Chromium via local Chrome 158 |
| Python (report tooling) | 3.9.6 with python-docx, openpyxl, PyMuPDF, Pillow |
| LibreOffice | 26.8.3.1 (DOCX → PDF) |
| Graphviz | 16.1.2 (diagram fallback) |

## 3. Application and database state

- Docker Desktop was initially unreachable in the Stage 2 session; it became available after the owner's
  Docker Desktop finished starting. `docker compose up -d --wait` started `easylang-postgres` and reported
  healthy.
- Backend: `http://localhost:8080/actuator/health` → `{"status":"UP"}`.
- Frontend: `http://127.0.0.1:5173/` → HTTP 200.
- Database: `easylang` on `localhost:55432`, user `easylang`; Flyway schema history has 15 successful
  migrations from V1 through V15. There are no V11/V12 files (numbering gap is historical, not a failed
  migration).
- Demo database size at audit: 20 users, 22 projects, 58 activities, 162 assignment rows, 3,499 work records,
  23 weekly estimates, 31 reviews, 31 review annotations, 108 notifications. This is the local demo portfolio,
  not a clean fixture; state-changing verification uses the disposable E2E database.
- Private review bytes live under `backend/data/review-documents` by default (configurable, Git-ignored).

## 4. Implemented modules observed in code

- **Authentication/security**: cookie JWT, BCrypt(12), CSRF double-submit cookie, role-scoped endpoints,
  protected React routes, generic login failure, logout cookie clearing.
- **Translator**: assigned activity list/search/filters; activity detail; daily records; weekly estimates;
  daily/weekly/submission reminders; Finish; weekly and final versions; PDF/DOCX upload; correction feedback;
  immutable review history; rework pages; one-time record edit requests; final receipt.
- **Chief Editor**: projects monitor; open queue with project/kind/search filters; PDF.js workbench with
  highlight/strike/box marks and linked comments; expected checking time; weekly availability/workload;
  approve/return decisions; annotated PDF download; closed-review read-only view.
- **Project Manager**: command center/monitoring; project and activity create/edit; planned dates; responsible
  and supporting translators; Chief Editor team and additional editor assignment; review transfer; Staffing
  Assignments/Availability/People; user create/edit/deactivate; translator replacement; activity progress;
  estimated total work; risk and translator-performance monitoring; record edit decisions.
- **Persistence**: PostgreSQL + Flyway, private filesystem document storage with SHA-256 metadata and
  transaction compensation.

## 5. Baseline test results (before Stage 2 changes)

Commands were run on the audited commit with the local environment.

| Suite | Command | Result | Notes |
| --- | --- | --- | --- |
| Backend | `cd backend && mvn test` | **121 tests, 0 failures, 0 errors, 6 skipped, 115 passed** | Six PostgreSQL-profile tests are intentionally skipped without `POSTGRES_INTEGRATION_TESTS=true`. |
| Frontend unit | `cd frontend && npm test` | **129 tests in 25 files, 129 passed** | Vitest `run` mode. |
| Frontend lint | `npm run lint` | **0 errors, 5 warnings** | Warnings are existing `react-refresh/only-export-components`. |
| Frontend build | `npm run build` | **PASS** | One chunk-size warning for the 575 kB entry bundle. |
| Isolated E2E | `npm run test:e2e:sprint4-isolated` | **FAIL (baseline)** | Both desktop Sprint 4 tests timed out on stale UI locators: `Weekly remaining estimate` button and `This week's version` heading. The product had moved those controls into the `Sections` navigation. Test code was updated to the current navigation; the rerun is recorded in `../testing/`. The failure was a test-maintenance defect, not an API/data failure. |

## 6. Documentation and source discrepancies found

1. **User-story count.** Workbook `Source Notes` says “Exactly 35 user-story rows”, but sheet `main` contains
   34 numbered rows and six Sprint 4 additions (S4-A…S4-F). Rows 19–22 are explicitly “included in US-17”.
   Stage 2 uses the actual workbook rows: 40 traceability rows, 36 unique stories.
2. **Story IDs in code comments.** `ProjectMonitoringService` comments call problematic activities US-34 and
   translation performance US-35, while the final workbook maps them to US-32 and US-33 and uses US-34 for
   structured volume units. The workbook is treated as authoritative; code behavior is mapped to US-32/US-33.
3. **README vs code.** README still labels Sprint 5 “Partial” and Sprint 6 “Planned”, while the code contains
   manager staffing, project/activity creation, progress, monitoring and editor-transfer features. The final
   report documents actual code, not the stale roadmap table.
4. **AGENTS.md.** Its summary says Sprint 3 is planned; the code and `docs/STATE.md` show Sprints 1–4 plus
   manager increments. `START_HERE.md` already flags this as stale.
5. **Architecture doc route list.** `docs/ARCHITECTURE.md` lists only a subset of current routes. The system
   architecture diagram and documentation use the actual `App.tsx` routes.
6. **Remote divergence.** `origin/main` includes a large CSS deletion and preview artifacts (see §1). It was not
   merged; do not treat remote HEAD as the tested build.
7. **Weekbook naming.** The supplied file is `EasyLang_User_Stories_Sprint_4_Updated.xlsx`; its `main` sheet is
   the final requirement source used here. Older sprint documents refer to US-31…US-36 mappings that do not
   match this file; they are historical context only.

## 7. Technical constraints and known limitations at baseline

- Localhost is the only running URL; there is no public deployment and no owner-provided hosting credentials.
- There is no public mock-up repository; teacher-required public access is not yet available.
- DOCX is download-only; in-app annotation is PDF-only.
- Rework/correction pages are page-based even when an activity uses another volume unit.
- Chief Editor workload uses manually saved weekly hours; no calendar due dates or automatic capacity.
- Closed Chief Editor reviews are readable by direct URL but not browsable as a closed-history list.
- Review bytes and database metadata require coordinated backup; no object storage or orphan reconciliation.
- `POSTGRES_INTEGRATION_TESTS` was not enabled in the baseline `mvn test`; the isolated Sprint 4 script runs
  its own PostgreSQL migration/concurrency acceptance tests.
- Human Usability Testing has not been performed in this session; protocols and templates are prepared and
  explicitly marked PENDING HUMAN TESTING.

## 8. Initial problem list (priority)

| ID | Priority | Problem | Status after Stage 2 |
| --- | --- | --- | --- |
| BASE-01 | P1 | US-34 structured volume unit was not selectable in the manager UI/API (always PAGES). | Fixed with DTO/service/UI and tests. |
| BASE-02 | P1 | Sprint 4 isolated E2E had two stale locators and timed out. | Test code updated; rerun recorded. |
| BASE-03 | P0 (submission) | No public working system URL for the teacher. | Open blocker; owner action required. |
| BASE-04 | P0 (submission) | No public mock-up repository link. | Open blocker; owner action required. |
| BASE-05 | P1 | Human usability evidence absent. | Protocols/templates ready; PENDING HUMAN TESTING. |
| BASE-06 | P2 | README/ARCHITECTURE drift. | Final documentation uses verified code; README left for owner. |
| BASE-07 | P2 | Remote `origin/main` diverges with a CSS regression. | Not merged; recorded. |

## 9. Baseline conclusion

The audited build is a working layered modular monolith with a substantial, tested implementation of the final
workbook. No unexplained P0 code defect was found in the baseline smoke checks. The mandatory submission gaps
are environmental (public URL, public mock-up repository) and human (usability evidence), not missing core
functionality. Stage 2 proceeds with the confirmed P1 US-34 fix, verification, diagrams and the eight-section
documentation package.
