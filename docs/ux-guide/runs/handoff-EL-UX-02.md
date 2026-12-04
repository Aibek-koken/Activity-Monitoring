# EL-UX-02 handoff — Chief Editor review workspace

## Status

Implemented and verified locally on `ux-refactor-night`. No commit, push, runner invocation, backend change, migration or dependency was made. Runner validation and commit remain pending.

## Stories and screens changed

- **US-15/US-16:** `/chief-editor` leads with the newest assigned open version across projects. The existing ownership-scoped global queue API supplies one item in one bounded request. Project cards, project-scoped open queue, search, Weekly/Final filter and pagination remain. The next review is one click from home.
- **US-17 and merged US-19–US-22:** `/chief-editor/reviews/:id` joins the loaded PDF, linked page/list marks, expected checking time, feedback, correction pages and one decision. A section bar gives direct access on mobile. Approve and Return show an immutable-decision confirmation. Return requires feedback and valid pages before confirmation. Closed reviews render result, time, pages, feedback, downloads and marks without edit controls. DOCX stays download-only, with textual feedback and pages rather than a fake preview.
- **US-18/US-23:** time entry remains explicit in hours and minutes. The home view compares whole-queue known hours with saved weekly availability, keeps unscored versions separate and qualifies a fit result when any estimate is missing. Unknown expected time is labelled “Estimate needed” in queue rows and “No versions scored yet” when none is scored.

## Files

- `frontend/src/pages/ChiefEditorDashboardPage.tsx`, `ChiefEditorReviewDetailPage.tsx`, `ChiefEditorReviewFlow.test.tsx`, `frontend/src/styles.css`.
- `frontend/e2e/ux-chief-editor.spec.ts`, `frontend/e2e/sprint4.spec.ts` (confirmation and scoped queue locators).
- `docs/ux-guide/screens-after/chief-editor/` and `INDEX.md`, `docs/ux-guide/runs/BACKLOG.md`, `DECISIONS.md`, this handoff and `docs/STATE.md`.

## Actual commands and outcomes

| Command | Outcome |
| --- | --- |
| `python3` read-only `openpyxl` check of current story workbook | PASS; confirmed US-15–US-18, merged US-19–US-22 and US-23 wording and QA rows. |
| `cd frontend && npm test -- --reporter=dot` | PASS: 104/104 in 16 files. Includes queue ordering, whole-queue availability, return validation, confirmation cancellation/failure and closed read-only state. |
| `cd frontend && npm run lint` | PASS. |
| `cd frontend && npm run build` | PASS, TypeScript and Vite. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/ux-chief-editor.spec.ts --project=desktop --timeout=120000` | PASS: 1/1 on disposable PostgreSQL. Uploaded PDF, opened newest review, checked project filter, saved a box mark and time, inspected return confirmation, approved, and reopened read-only. Asserted no page overflow at 1440/1024/390 on captured queue and review states. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/sprint4.spec.ts --project=desktop --timeout=120000` | PASS: 2/2 cross-role PDF, correction, weekly/final and security flows after adapting the confirmation step. |
| `cd backend && mvn test` | NOT RUN; backend files unchanged. |
| Full Playwright matrix | NOT RUN; the isolated Chief Editor and Sprint 4 desktop flows were run. |

An exploratory Chief Editor browser rerun timed out after navigating to `/login` before the asynchronous translator sign-out finished. The spec now waits for `/login` and passed. Two further exploratory runs found ambiguous Playwright labels (`Version`, `Feedback`); locators were scoped to their controls and the final run passed. These were test timing/locator issues, not product failures.

## Screenshots and measured budgets

The [Chief Editor image index](../screens-after/chief-editor/INDEX.md) links 18 loaded viewport PNGs at 1440×900, 1024×768 and 390×844, including project queue, open PDF, saved mark, closed result and mobile marks/decision/return confirmation. The isolated browser test checks `documentElement.scrollWidth - innerWidth ≤ 1px` for all three sizes on the captured queue and review states. A long mobile full-page screenshot repeated the sticky header in Chromium; exact viewport captures replaced it.

| Path | Measured actions | Target | Evidence |
| --- | ---: | ---: | --- |
| Home → next open review | 1 click | ≤2 | Isolated browser link and loaded workbench |
| Saved mark → decision recorded | 2 clicks (Approve, Confirm approval) | ≤2 | Isolated browser write-through |
| Mobile section jump → decision | 1 jump, then 2 decision clicks | Decision ≤2 after reaching form | Isolated 390px browser capture and write-through |

Typing, scrolling and system waits are excluded per `04-ux-rules.md`. File upload and mark drawing are separate required actions, not counted as decision actions.

## Decisions, limitations and next stage

The existing unfiltered queue endpoint already enforces assignment and sorts newest first, so the shortcut needs no backend field. It adds one `size=1` request per dashboard load. Capacity uses the workload response for the whole queue and never sums only the visible project/page. PDF marking is optimized for desktop; on mobile, reading, linked marks, checking time and decisions work, while a note recommends a larger screen for precise marks. The screenshot PDF is a valid one-page blank fixture, which tests the scanned-region box path and page/list linkage; it does not evidence text selection on a real prose PDF. Sprint 4 browser coverage still exercises correction handoff. A DOCX browser capture remains open in `BACKLOG.md`; the existing download-only implementation is unchanged.

Stage 03 may proceed with Manager screens. Stage 04 owns paired before/after visual comparison and remaining screenshot coverage.
