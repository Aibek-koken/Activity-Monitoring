# Testing Evidence Index for the Video

| Evidence | File / command | What to show on camera |
| --- | --- | --- |
| Backend final | `final-delivery/testing/logs/backend-final-2026-12-08.txt`; `cd backend && mvn test` | 122 tests, 116 passed, 0 failed, 6 PostgreSQL-profile skips. Explain the skips. |
| Frontend final | `final-delivery/testing/logs/frontend-unit-final-2026-12-08.txt`; `cd frontend && npm test` | 130 tests in 25 files, all passed. |
| Lint | `final-delivery/testing/logs/frontend-lint-final-2026-12-08.txt`; `npm run lint` | 0 errors, 5 existing warnings. |
| Build | `final-delivery/testing/logs/frontend-build-final-2026-12-08.txt`; `npm run build` | Production build succeeds. |
| Isolated PostgreSQL + E2E | `npm run test:e2e:sprint4-isolated`; log in `testing/logs/` | 3/3 PostgreSQL acceptance plus desktop cross-role flow. |
| Acceptance cases | `testing/ACCEPTANCE_TEST_CASES.xlsx` | Given/When/Then, expected/actual, status, evidence. |
| Coverage | `testing/TEST_COVERAGE_MATRIX.xlsx` | Unit/integration/E2E/usability mapping per story. |
| Bug report | `testing/BUG_REPORT.xlsx` | US-34 fix, E2E drift, open submission blockers. |
| Usability protocol | `testing/USABILITY_TEST_PROTOCOL.docx` | Real participant task and observation fields. |
| Usability results | `testing/USABILITY_RESULTS_TEMPLATE.xlsx` | PENDING HUMAN TESTING until the team fills it. |
| Screenshots | `testing/screenshots/` | Current UI for all three roles, desktop and mobile. |
| Traceability | `audit/USER_STORY_TRACEABILITY.xlsx` | 40 rows, 36 unique stories, implementation/test mapping. |
| Baseline audit | `audit/BASELINE_REPORT.md` | Commit, environment, initial counts, discrepancies. |
| Diagrams | `diagrams/README.md` | Architecture, ERD, sequence, lifecycle, workflow. |

## Suggested narration for Part II

"Testing was not only a green screenshot. We ran unit tests for business rules and role isolation, integration
tests for controllers/services/repositories/security, and a disposable PostgreSQL run for migration and
concurrency. The isolated Playwright flow exercises the real cross-role submission, correction and approval.
The baseline E2E failed on stale UI locators after our UX refactor; we fixed the test and retained the failure log
rather than hiding it. Human usability testing is a separate mandatory process; the team protocol and observation
sheet are ready, and the real sessions are recorded separately."

Do not say "all tests passed" without the six intentional skips and the human-testing status. Do not show a
Playwright run as a human usability test.
