# Sprint 6 — US-29 and US-30 QA report

**Date:** 2026-12-02  
**Branch:** `feature/arlan-us29-us30`  
**Final tested backend commit:** [55624e4](https://github.com/Aibek-koken/Activity-Monitoring/commit/55624e40698364bb8bf24b7cefc51b7d5f6514a1)  
**Tested frontend commit:** [a82e787](https://github.com/Aibek-koken/Activity-Monitoring/commit/a82e787c10dbe516e0bff12965e0d6b0fabe06a3); no frontend code changed afterward.  
**Environment:** GitHub Codespaces, Java 17, Spring Boot 3.5.6, Maven Surefire, PostgreSQL 17.12, H2 test profile, Vitest, ESLint, TypeScript and Vite.  
**Verdict:** Branch regression passed. Team integration and production acceptance remain separate gates.

## 1. Final results

| Suite | Executed | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Backend — full Maven suite | 106 | 106 | 0 | 0 |
| Frontend — Vitest | 87 | 87 | 0 | 0 |
| Total | 193 | 193 | 0 | 0 |

Backend errors: 0. Frontend test files: 12/12. ESLint, TypeScript and Vite production build succeeded. The final backend screenshot shows completion on 2026-12-02 at 09:49:34 UTC, elapsed time 1:23. Earlier PostgreSQL logs identify a disposable database and show Flyway applying all 12 migrations through V13. The final run used POSTGRES_INTEGRATION_TESTS=true as instructed and reported zero skips.

Evidence is the developer's Codespaces terminal logs/screenshots supplied during the implementation session, plus browser screenshots and manual confirmations. The logs are not committed to the repository: they may contain test JWT/CSRF cookies. The report records results without copying tokens.

## 2. Test coverage for this delivery

| Story | Backend tests | Frontend tests | Total |
| --- | ---: | ---: | ---: |
| US-29 | 16 | 5 | 21 |
| US-30 | 8 | 9 | 17 |
| New story tests | 24 | 14 | 38 |

The remaining 155 tests are existing regression cases, including the repaired PostgreSQL edit-approval test. New manager backend tests use the H2 test profile. Six existing PostgreSQL-specific regression cases were enabled in the full run; this is not a claim that all 106 backend tests ran on PostgreSQL.

### US-29 backend acceptance cases — ManagerEditorIntegrationTest

| Case | Verified behavior |
| --- | --- |
| Workload and candidate visibility | Assigned editors and eligible external candidates returned with capacity information |
| Ownership | Foreign project hidden; unauthorized role rejected |
| Authentication | Anonymous request denied |
| Role boundary | Non-manager HTTP request denied |
| Additional assignment | Responsible editor retained; new assignment assisting only |
| Unknown / unavailable capacity | Rejected when spare capacity is not confirmed |
| Role validation | Translator cannot be assigned as Chief Editor |
| Foreign assignment | Cannot assign to another manager's project |
| CSRF and request validation | Missing token rejected; invalid input rejected |
| Assignment API | HTTP creation succeeds |
| Review transfer | Audit and estimate retained; new owner can open and decide; old owner loses review access |
| Closed review | Transfer rejected |
| Foreign review | Transfer rejected |
| Invalid target | Unassigned assistant rejected |
| Stale transfer | Expected owner mismatch rejected; audit unchanged |
| Owned project picker | Owned projects including those without activities; no foreign projects; wrong role denied |

### US-29 frontend acceptance cases — ProjectManagerEditorsPage.test.tsx

| Case | Verified behavior |
| --- | --- |
| Workload cards | Metrics rendered; unknown capacity excluded from choices |
| Assignment confirmation | Confirm triggers API request and reload |
| Transfer confirmation | Cancellation does not mutate; confirmation includes expected current editor |
| Empty state | No project state shown |
| Error recovery | Failed request can be retried |

### US-30 backend acceptance cases — ManagerProgressIntegrationTest

| Case | Verified behavior |
| --- | --- |
| Historical translators | Records retained after replacement; unrelated activity excluded; rework separate |
| Missing hours | All-null hours remain unknown |
| Empty history | Missing aggregates, estimate and last record date are unknown |
| Explicit zero | Zero hours and zero remaining estimate preserved |
| Latest estimate | Newest week takes precedence over a later edit of an older week |
| Owned activity list | Unassigned activities included; foreign activities excluded |
| Foreign / missing detail | HTTP 404 without exposing foreign activity existence |
| Role and authentication | Anonymous/wrong-role requests denied; service role check enforced |

### US-30 frontend acceptance cases — ProjectManagerProgressPage.test.tsx

| Case | Verified behavior |
| --- | --- |
| Metrics | Actual numeric values, partial-hour note and reported-volume caveat displayed |
| Unknown values | Omitted nullable fields shown as Unknown |
| Actual zero | Zero distinguished from unknown |
| Project filter | Matching activity loaded |
| Status and search | Filters applied and cleared |
| Activity switch / refresh | Correct detail fetched and metrics updated |
| Empty state | No detail request without activities |
| List error | Retry recovers |
| Detail error | No stale detail displayed; retry recovers |

## 3. Manual browser acceptance

| Scenario | Evidence | Result |
| --- | --- | --- |
| Manager opens Chief Editors | Browser screenshots of project and workload cards | Pass |
| Unknown capacity excluded | Sofia has 20 unestimated reviews and unknown availability; assignment unavailable | Pass |
| Editor availability update | Elias displayed with 40 h weekly/spare capacity | Pass |
| Additional assignment | Public Health Portal screenshot: Sofia responsible, Elias additional; success message, one additional editor | Pass |
| Review transfer | User confirmed successful transfer after following the transfer workflow | User-confirmed |
| Activity Progress | User confirmed inspection of the page and manual checks | User-confirmed |
| Receiving editor browser session | Not separately evidenced; access change covered by backend integration test | Pending independent browser evidence |

Manual confirmations are not a substitute for a recorded end-to-end browser test suite. The user was operating a separate demo database, not a shared production database.

## 4. Regression history

| Commit / stage | Outcome | Resolution |
| --- | --- | --- |
| Initial US-29 transfer implementation | Test compilation failed because a local helper shadowed Spring Security's user postprocessor | Renamed helper to findUser |
| 8eccc46 | 15 US-29 tests passed, 5 older auth tests errored after CSRF postprocessor altered shared filter repository | Replaced new test postprocessor calls with real CSRF cookie/header pairs |
| 0ffbf1d | 91 passed, 6 skipped; no failures/errors | H2 regression verified |
| 6955c16 | 92 backend passed, 6 skipped; 78 frontend passed | US-29 frontend and browser assignment/transfer verified |
| a82e787 | 105/106 backend passed including enabled PostgreSQL suite; 87/87 frontend passed | Old PostgreSQL test expected direct record edit without approval |
| 55624e4 | 106/106 backend passed; 0 failures, errors or skips | Updated test to follow actual one-time approval workflow; production security unchanged |

The final regression fix added assertions for denial without approval, request creation, manager approval, successful edit, denial of approval reuse and preservation of the updated values after denial. The original create, duplicate-record and progress assertions were retained.

## 5. Reproduce the checks

Use a dedicated Codespaces/local Docker environment. Never point the test profile at a working database. Ensure the PostgreSQL container is healthy and Java 17 is selected before running Maven.

```bash
cd /workspaces/Activity-Monitoring
git pull --ff-only origin feature/arlan-us29-us30
docker compose up -d --wait

TEST_DB="easylang_qa_$(date +%s)"
docker exec easylang-postgres createdb -U easylang "$TEST_DB"
export POSTGRES_TEST_DB_URL="jdbc:postgresql://localhost:55432/$TEST_DB"

cd backend
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export PATH="$JAVA_HOME/bin:$PATH"
POSTGRES_INTEGRATION_TESTS=true mvn test
```

Adjust paths for non-Codespaces environments. If database creation fails, stop and resolve the issue instead of running tests against an existing working database. The test report is under backend/target/surefire-reports. Expected branch result:

```text
Tests run: 106, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
```

Frontend (from repository root):

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
git status --short
```

Expected: 87 passed tests in 12 files, successful lint and production build. The existing ErrorBoundary test intentionally emits a caught TypeError to exercise fallback rendering.

For targeted H2 manager tests:

```bash
cd backend
POSTGRES_INTEGRATION_TESTS=false mvn -Dtest=ManagerEditorIntegrationTest,ManagerProgressIntegrationTest test
```

Expected: 24 passed. For the specific PostgreSQL regression, use the isolated database configuration above and `POSTGRES_INTEGRATION_TESTS=true mvn -Dtest=TranslatorActivityPostgresIntegrationTest test`.

## 6. Integration acceptance gates

- Resolve shared navigation/API/style conflicts without dropping teammates' features.
- Verify Flyway migration order with the team and test clean install and upgrade from V9 on a disposable combined database.
- Run all tests, including all PostgreSQL regression tests, on the merged candidate. Counts may increase as teammate tests are integrated.
- Verify manager authorization, transferred-review access in both editor sessions, and aggregate reporting after a translator replacement.
- Consider dedicated PostgreSQL manager transfer concurrency coverage and load testing before production release. Current H2 tests and existing PostgreSQL regressions are useful but do not certify all manager-specific PostgreSQL races or scalability.
- Obtain integrator review; do not claim main or production deployment has been validated on this branch alone.

**Release recommendation:** Accept this feature branch for team review and integration. Do not bypass the combined-branch acceptance gates.
