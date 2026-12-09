# EasyLang Test Plan

Version: Stage 2 final verification
Date: 2026-12-08
Baseline commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` plus the Stage 2 US-34 change described in
`../reports/IMPLEMENTATION_CHANGELOG.md`.

## 1. Purpose and scope

This plan verifies that the final EasyLang build implements the 36 unique User Stories in
`final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx` and that the teacher-required testing types
are present: **Usability Testing**, **Unit Testing** and **Customer Acceptance Testing (QA)**, with supporting
Integration and End-to-End tests where they add evidence.

In scope: authentication and role isolation, translator daily work/estimates/finish/submission/correction,
Chief Editor PDF review and workload, Project Manager projects/staffing/progress/monitoring/edit decisions,
private document storage, Flyway migrations and the cross-role correction loop.

Out of scope for this run: production load testing, penetration testing, email delivery, real time-off
calendars, public cloud deployment, live human usability sessions (prepared but PENDING HUMAN TESTING).

## 2. Test environment

| Layer | Environment |
| --- | --- |
| Backend unit/integration | Java 17.0.17, Maven 3.9.11, Spring Boot 3.5.6, H2 2.3 for the default profile |
| Database-specific | PostgreSQL 17.11 via Docker Compose (host 55432) and a disposable PostgreSQL cluster created by the isolated runner |
| Frontend unit | Node 22.22.0, Vitest 3.2.4, jsdom 27, Testing Library |
| Browser E2E | Playwright 1.63.0, Chromium/Chrome 158, desktop 1280×900 plus read-only tablet/mobile projects |
| Documents | python-docx, LibreOffice 26.8.3.1, PyMuPDF for report generation and PDF inspection |
| Diagrams | Lucid MCP (created documents) + Graphviz fallback; local PNG/PDF exports |
| Isolated write-through | `frontend/scripts/run-sprint4-e2e.sh`: disposable PostgreSQL cluster, private document root, random loopback ports, automatic teardown |

State-changing browser tests are never executed against the shared Compose demo database. The isolated runner
creates and destroys its own cluster. Read-only browser checks may use the demo portfolio.

## 3. Test strategy and types

### 3.1 Unit Testing (mandatory, all User Stories)

- Backend service/controller tests exercise business rules, validation, role denial, ownership and state
  transitions. Spring Boot integration slices use MockMvc and real repositories on H2.
- PostgreSQL-specific tests exercise migration V5/V13 constraints, row locking and concurrent decisions.
- Frontend Vitest tests exercise components, formatting, URL filters, error states and mutation payloads.
- Unit tests are mapped to User Stories in `TEST_COVERAGE_MATRIX.xlsx`; a test may cover several stories when
  the mapping is explicit.

### 3.2 Integration Testing (supporting)

- Controller → service → repository → database paths, Spring Security role checks, CSRF rejection, Flyway
  migration validation, private document write/read/rollback, reminder transaction behavior.
- PostgreSQL profile tests are run by the isolated acceptance script. The default `mvn test` run reports six
  intentionally skipped PostgreSQL cases; this is recorded, not hidden.

### 3.3 Customer Acceptance Testing (mandatory, each story)

- Given/When/Then scenarios are in `ACCEPTANCE_TEST_CASES.xlsx` and `ACCEPTANCE_TEST_REPORT.md`.
- Automated integration/E2E tests are accepted as execution evidence when the scenario and assertion match the
  story. UI-only behavior is confirmed with Playwright browser checks and screenshots.
- A scenario that was not executed is `NOT RUN`; no PASS is inferred from code inspection alone.

### 3.4 End-to-End Testing (supporting)

- `e2e/sprint4.spec.ts` runs the final-version correction loop and the weekly version/rework loop on a
  disposable database, including CSRF denial and cross-role access checks.
- `e2e/auth.spec.ts` covers login/logout and workspace isolation.
- `e2e/sprint3.spec.ts` covers translator estimates, finish and submission.
- Read-only UX specs cover shell navigation, translator, Chief Editor and Project Manager views at desktop,
  tablet and mobile widths.

### 3.5 Usability Testing (mandatory, PENDING HUMAN TESTING)

- `USABILITY_TEST_PROTOCOL.docx` contains the full moderator script and all 36 task protocols.
- `USABILITY_RESULTS_TEMPLATE.xlsx` is the observation sheet: target profile, goal, inputs, preconditions,
  steps, success criteria, time, problems, feedback, severity, recommendation and status.
- `HUMAN_TESTER_HANDOFF.md` explains how to run the sessions, which demo accounts to use and how to return
  evidence. No participant names, times, feedback or success rates are invented in this package.

## 4. Entry and exit criteria

**Entry:** Docker/PostgreSQL reachable; backend health `UP`; frontend HTTP 200; dependencies installed; isolated
runner prerequisites (`initdb`, `pg_ctl`, `createdb`) present; demo accounts available.

**Exit for this run:** backend and frontend suites pass with documented skips; isolated E2E completes; all
mandatory stories have an honest status; every PASS has a log or screenshot; open blockers are listed in
`../reports/REMAINING_BLOCKERS.md`. Human usability results and public URLs remain outside the agent's control.

## 5. Data and privacy

- Demo data only: `Maya Chen`, `Ravi Anand`, `Elias Brooks`, `Sofia Bianchi`, `Oliver Grant` and fictional
  projects. No real client documents are used.
- Demo password is shared only with the project owner/team; production credentials and JWT secrets are not in
  this repository or reports.
- Uploaded test PDFs are synthetic one-page documents generated inside the test suite.
- Screenshots contain demo data only.

## 6. Execution matrix

| Suite | Command | Frequency |
| --- | --- | --- |
| Backend | `cd backend && mvn test` | Every change; final regression |
| Frontend unit | `cd frontend && npm test` | Every change; final regression |
| Lint/build | `npm run lint`, `npm run build` | Every frontend change; final regression |
| Isolated E2E | `cd frontend && npm run test:e2e:sprint4-isolated` | Final cross-role verification |
| Read-only UX | `npx playwright test e2e/ux-*.spec.ts e2e/auth.spec.ts --project=desktop` | Final browser evidence |

## 7. Defect management

Defects are recorded in `BUG_REPORT.xlsx` with severity P0–P3, reproduction steps, expected/actual behavior,
evidence, fix and regression test. A failed test is never converted to a skip to obtain a green run. Intentional
skips must have a stated reason and a compensating check.
