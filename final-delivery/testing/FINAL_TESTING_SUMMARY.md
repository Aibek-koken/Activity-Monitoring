# EasyLang Final Testing Summary

Date: 2026-12-08 (headline runs); pages-only follow-up 2026-12-09
Build: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix, then pages-only volume change

> **Post-report update — 2026-12-09.** Volume reporting is now pages-only (CHG-03). V16 normalizes legacy
> activities to `PAGES` and the unit selector was removed. The current working tree reports backend 129 tests
> (123 passed, 6 PostgreSQL-profile skips) and frontend 141/141, with lint and production build passing. The
> headline runs below remain the evidence for the earlier build.
Environment: Java 17.0.17, Maven 3.9.11, Spring Boot 3.5.6, H2 2.3 + PostgreSQL 17.11, Node 22.22.0,
Vitest 3.2.4, Playwright 1.63.0 (Chrome 158), macOS ARM64.

## 1. Headline results

| Check | Result | Evidence |
| --- | --- | --- |
| Backend unit/integration | **122 tests, 116 passed, 0 failed, 0 errors, 6 skipped** | `logs/backend-final-2026-12-08.txt` |
| Frontend unit/component | **130 tests, 130 passed, 0 failed** | `logs/frontend-unit-final-2026-12-08.txt` |
| Frontend lint | **0 errors, 5 warnings** | `logs/frontend-lint-final-2026-12-08.txt` |
| Frontend production build | **PASS** | `logs/frontend-build-final-2026-12-08.txt` |
| Isolated PostgreSQL acceptance | **3/3 passed** (migration/concurrency) | Isolated runner log |
| Isolated cross-role Playwright | **PARTIAL — 1 of 2 flows passed in the best recorded run; flow 2 still fails on a UI timing/state assertion** | `logs/e2e-*.txt`; `frontend/test-results/` |
| Read-only role smoke | **PASS 1/1** (translator/editor/manager routes + cross-role denial) | `logs/e2e-final-smoke-2026-12-08.txt` |
| API cross-role smoke | **PASS** (manager 403 on translator API; 19 owned projects) | `logs/final-cross-role-api-smoke-2026-12-08.txt` |
| Human usability | **PENDING HUMAN TESTING** | Protocol/template ready; no real participants yet |

## 2. Interpretation

- The six backend skips are the PostgreSQL-profile tests that require `POSTGRES_INTEGRATION_TESTS=true`.
  They are intentional and documented; the isolated runner executes the Sprint 4 PostgreSQL cases.
- The frontend warnings are existing `react-refresh/only-export-components` warnings, not errors.
- The build has one chunk-size warning (575 kB entry) but completes successfully.
- US-34 volume reporting was standardized on pages after this report (CHG-03); the obsolete structured-unit test
  was replaced by `alwaysStoresPagesAsTheVolumeUnit` and the manager flow test that asserts no unit field is sent.

## 3. Isolated Sprint 4 E2E

The runner creates a disposable PostgreSQL cluster, database and private document root, runs the three
PostgreSQL migration/concurrency tests, starts isolated backend/frontend processes, runs the desktop cross-role
flow, and tears everything down.

Baseline: the three PostgreSQL tests passed; both Playwright flows failed on stale UI locators
(`Weekly remaining estimate` button, `This week's version` heading, `Open review workload` label,
`.review-queue` class, old `/chief-editor?project=` URL). This was test drift after the UX refactor. The spec was
updated to the current UI without changing product code.

Final browser result: **PARTIAL — 1 of 2 desktop flows passed; the second flow still failed at a UI
timing/state assertion after the maintenance attempts.** Flow 1 (final submission → return → corrected cycle →
approval → manager progress) passed in the 23:14 run. Flow 2 (weekly version → marks → rework → finish → final
approval) failed at different points (`Weekly version under checking` not visible, then a sign-in redirect). The
failures are retained in `frontend/test-results/` and the logs; the spec is not claimed green. A separate
read-only role smoke passed 1/1 (`logs/e2e-final-smoke-2026-12-08.txt`).

## 4. Previously failed / blocked checks

| Check | Status | Reason | Action |
| --- | --- | --- | --- |
| Baseline Sprint 4 E2E | FAIL | Stale locators after UX refactor | Test updated; flow 1 now passes, flow 2 remains flaky/red and is recorded |
| PostgreSQL-profile tests in plain `mvn test` | SKIPPED (6) | Require `POSTGRES_INTEGRATION_TESTS=true` and a real PostgreSQL database | Isolated runner covers Sprint 4 PostgreSQL cases; enable the profile for a full PostgreSQL regression |
| Public deployment | BLOCKED | No hosting credentials/domain from owner | Owner action; local run instructions are ready |
| Public mock-up URL | BLOCKED | No public repository/publish approval | Owner action; local publish-ready repository prepared |
| Human usability sessions | PENDING | Real participants not available in the agent session | Team runs protocol and fills results template |
| Video presentation | NOT STARTED | Team records it | Video materials prepared in `../video-materials/` |

## 5. Readiness statement

The automated code and acceptance layers are ready for a supervised local demonstration and course review, with one
outstanding E2E flow (weekly-version path) that must be stabilized or reported as a known test issue. The delivery
is **not** fully submission-ready until the public URL, public mock-up link and real usability evidence are supplied.
These are owner/team actions, not hidden product failures.

## 6. Intentional skips and non-claims

- No production load, penetration or availability test was performed; no SLA is claimed.
- No real client document, personal data or production credential was used.
- DOCX in-app annotation is not claimed; DOCX is download-only.
- Non-page correction/rework is not claimed; rework remains page-based.
- Closed Chief Editor history is readable by direct URL but is not a browsable archive.
- The agent did not conduct human usability testing, interviews or participant feedback.
