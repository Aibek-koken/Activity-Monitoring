# EL-UX-00 baseline (2026-12-05)

Captured on `ux-refactor-night` before the shared shell redesign. These are observed command outcomes, not stage gate claims.

| Command | Outcome | Classification |
| --- | --- | --- |
| `cd backend && mvn test` | PASS: 117 run, 0 failures, 0 errors, 6 skipped; BUILD SUCCESS. | Existing baseline; PostgreSQL-specific cases skip in default profile. |
| `cd frontend && npm test` (first attempt) | NOT RUN: `vitest: command not found`. | Dependencies were absent. |
| `cd frontend && npm run lint` (first attempt) | NOT RUN: `eslint: command not found`. | Dependencies were absent. |
| `cd frontend && npm run build` (first attempt) | NOT RUN: `tsc: command not found`. | Dependencies were absent. |
| `cd frontend && npm ci` | PASS: 285 packages installed. | Lockfile install; no dependency added. |
| `cd frontend && npm test` | FAIL: 96 passed, 1 failed in 15 files. `ChiefEditorReviewFlow.test.tsx` finds two buttons named “Hide navigation”; the assertion expects only the sidebar control. | Pre-existing duplicate shell toggle. |
| `cd frontend && npm run lint` | PASS. | Existing baseline. |
| `cd frontend && npm run build` | PASS, Vite built in 3.84s. | Existing baseline. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/auth.spec.ts --project=desktop` | FAIL: 5 passed, 2 failed. Chief Editor and Project Manager tests expect obsolete “Welcome, Elias/Oliver” headings. | Pre-existing stale expectations; current pages display “Your projects” and “Staffing”. |

An initial screenshot run was interrupted after six loaded Translator images because the test reused a signed-in browser context for the next role. The capture script was corrected to sign out between roles and rerun before visual changes. Only the completed rerun images are indexed as evidence.
