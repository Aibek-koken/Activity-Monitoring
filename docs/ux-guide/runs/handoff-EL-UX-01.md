# EL-UX-01 handoff

## Status

Translator workspace refactor implemented. No commit, push, runner invocation, backend change, migration or dependency was made. Runner validation and commit remain its responsibility.

## Stories and screens changed

- US-03–US-05: assigned-work list has visible number/name search, URL-backed role and status filters, advanced date filters, personal logged pages, state and next-action text. Detail/back retains the list query.
- US-06–US-10, S4-B: activity identity and separate weekly remaining, unfinished rework and total lead the work page. Weekly estimate links expand and reach the form; daily reminders without an activity ID resolve to an active assigned daily form. Daily history and approved one-time old-record edit remain below current work.
- US-11–US-14, S4-A, S4-B: current weekly/final/correction action is placed before the daily form and histories. Correction feedback, exact pages, rework entry and corrected upload are grouped. Review version history and final receipt are preserved.
- S4-C–S4-F: notification details/history, manager edit approval, review history, immutable download links and final checking receipt are retained. The edit dialog now shows the target record date, pages and hours.

## Files

`frontend/src/pages/TranslatorActivitiesPage.tsx`, `frontend/src/pages/TranslatorActivityDetailPage.tsx`, `frontend/src/components/TranslatorNotificationCenter.tsx`, `frontend/src/styles.css`, their translator unit tests, `frontend/e2e/ux-translator.spec.ts`, `docs/ux-guide/screens-after/translator/`, this handoff, `runs/BACKLOG.md`, `runs/DECISIONS.md`, and `docs/STATE.md`.

## Commands and outcomes

| Command | Outcome |
| --- | --- |
| `cd frontend && npm test -- --reporter=dot` | PASS: 103/103 tests in 16 files. Includes an unapproved old-record update guard. |
| `cd frontend && npm run lint` | PASS. |
| `cd frontend && npm run build` | PASS, TypeScript and Vite. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/ux-translator.spec.ts --project=desktop` | PASS: 4/4. Covered loaded task paths, empty/error/retry, assisting read-only state, correction fixture and 1440/1024/390 overflow. Earlier exploratory runs failed on ambiguous test locators, which were corrected. |
| `bash frontend/scripts/run-ux-e2e.sh e2e/sprint3.spec.ts e2e/sprint4.spec.ts --project=desktop` | PASS: Sprint 3 2/2 and Sprint 4 2/2, each on a fresh disposable database with one Playwright worker. Repair gate rerun on 2026-12-05. |
| `cd backend && mvn test` | NOT RUN; backend code is unchanged. |
| Full Playwright suite | NOT RUN; the translator, Sprint 3 and Sprint 4 desktop specs were run separately. |

## Screenshots and viewport evidence

`../screens-after/translator/INDEX.md` links the loaded list/detail/correction images at 1440×900, 1024×768 and 390×844, plus the open estimate form at 390×844. The correction state uses a read-only intercepted API response on a demo activity because the isolated demo has no open correction review. The browser spec asserts document overflow ≤1px at all three sizes for the list, detail and correction, and at 390px for the estimate and assisting read-only state. These are full-page captures, not loading states.

## Measured interaction budgets

| Path | Measured actions | Target | Evidence |
| --- | ---: | ---: | --- |
| List → daily record saved | 2 (open, save) | ≤3 | Isolated Playwright write-through |
| Bell → weekly estimate saved | 3 (bell, direct reminder link, save) | ≤3 | Isolated Playwright write-through |
| List → weekly version sent | 3 (open, choose file, send) | ≤3 | Isolated Playwright PDF upload |
| Bell → correction context | 2 (bell, direct reminder link) | ≤2 | Link routing asserted in unit test; open correction content and mobile overflow checked with Playwright response fixture |

Typing and system waits are excluded, per `04-ux-rules.md`. The real edit-request approval and final submission are retained but not timed in this stage.

## Decisions and limits

- No activity-wide completion percentage is shown. Logged volume is personal; unknown quantities show “Not reported” or “Not set” while measured zero remains zero.
- Weekly and final versions continue through their existing separate API mutations. File selection, read-only checking states, review history and the final receipt remain intact.
- A stale correction notification can still exist when the review is already closed. The link goes to the activity; the current review state remains authoritative. A live editor-to-translator correction browser scenario is in `BACKLOG.md`.
- No dependency was added. `DECISIONS.md` records the detail ordering, filter and reminder choices.
- The Sprint 3 browser spec now uses the current “Remaining pages” label and uploads a valid PDF before final submission. The launcher isolates multiple write-through spec files in separate databases and uses one worker, preventing seeded activity changes from crossing files. This repaired the reported combined desktop gate without changing product mutations.

## Next stage

EL-UX-02 can change Chief Editor screens and shared styles. EL-UX-04 owns paired before/after comparison and remaining role captures. Do not treat the correction fixture as a live review-decision regression.
