# EL-UX-03 handoff — Project Manager command center

## Status

Implemented on `ux-refactor-night` without a commit, push or runner invocation. Manager risk, staffing, projects, progress, Chief Editors and edit requests retain their existing backend ownership and mutations. No backend or migration was changed, and no dependency was added. The runner owns final validation and commit.

## Stories and screens changed

- **US-34/US-35:** `/project-manager` now opens on high-severity flagged activities. Each card names the activity and project, responsible person, server-authored reasons and unit-aware evidence, with direct activity, progress and staffing links. The longer rule explanation follows the risk list. Translator performance remains below it with source counts and units. `/project-manager/monitoring` stays as a compatible route.
- **US-24, US-27–US-30:** `/project-manager/staffing` replaces the dense eleven-column table and repeated row-level replacement forms with a selected-activity desk. It joins identity, status, current team, planned dates, assignment date, reported hours, translated volume, remaining estimate, estimated total, rework and existing risk signals. The candidate list displays open assignment count in the manager's projects; selecting a person reveals their other assigned activities and role before the replace action. The project and activity details still support project creation/edit, initial responsible assignment and supporting translators. Activity links deep-link to the correct staffing selection.
- **US-31:** Additional Chief Editor assignment and open-review transfer remain at `/project-manager/chief-editors`, with existing confirmations and rules. Project detail now links there directly.
- **US-32/US-33/US-36:** The latest estimate week and snapshot, reported hours, volume unit and rework are separate; missing values stay unknown. Risk-to-progress links select the corresponding activity. No historical series, inferred completion percentage or cross-unit sum was added.
- **US-07:** The one-time daily-record edit approval queue and decisions remain at `/project-manager/requests`.

## Files

- Frontend: `src/App.tsx`, `components/ManagerNavigation.tsx`, `pages/ProjectManagerDashboardPage.tsx`, `ProjectManagerMonitoringPage.tsx`, `ProjectManagerProgressPage.tsx`, `ManagerActivityDetailPage.tsx`, `ManagerProjectDetailPage.tsx`, `ProjectManagerRequestsPage.tsx`, `src/styles.css`, `src/lib/api.ts`.
- Tests: `src/pages/ProjectManagerDashboardPage.test.tsx`, `ProjectManagerMonitoringPage.test.tsx`, `ProjectManagerProgressPage.test.tsx`, `src/lib/api.test.ts`, `e2e/ux-project-manager.spec.ts`, `e2e/auth.spec.ts`, `e2e/ux-shell.spec.ts`.
- Documentation: `screens-after/project-manager/`, its `INDEX.md`, `runs/BACKLOG.md`, `runs/DECISIONS.md`, this handoff and `docs/STATE.md`.

## Actual commands and outcomes

| Command | Outcome |
| --- | --- |
| `python3` read-only `openpyxl` scan of current Sprint 5/6 workbook | PASS; checked current US-27–US-30 and US-34–US-36 wording and the workbook's US-31–US-36 sprint mapping. |
| `cd frontend && npm test -- --reporter=dot` | PASS: 107/107 in 17 files after the final risk-panel addition. |
| `cd frontend && npm run lint` | PASS after the final risk-panel addition. |
| `cd frontend && npm run build` | PASS after the final risk-panel addition. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/ux-project-manager.spec.ts --project=desktop --timeout=120000` | PASS after the empty-success response fix: 1/1; risk drill-down, comparison, replacement and 30 loaded viewport screenshots. Final recapture passed after the risk-panel addition and included the flagged staffing deep-link state. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/ux-shell.spec.ts --project=desktop --timeout=120000` | PASS: 1/1 after scoping the translator activity row locator; checked shared route navigation and no overflow at 1440/1024/390. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/ux-project-manager.spec.ts e2e/auth.spec.ts e2e/ux-shell.spec.ts --project=desktop --timeout=120000` | Manager 1/1 and auth 7/7 passed on separate disposable databases. The shell initially timed out on a hidden translator notification link in its broad selector; after scoping it to the activity row, the isolated shell run passed 1/1 with all three viewport overflow checks. |
| `cd backend && mvn test` | NOT RUN; backend production files unchanged. |
| Full Playwright matrix | NOT RUN; isolated desktop manager, auth and shell paths cover all three requested viewport sizes. |

The first manager browser run found that replacement saved on the server with HTTP 200 and an empty body while the shared request parser expected JSON. It displayed an error after a successful mutation. The parser now accepts empty successful bodies, with a unit regression and write-through browser pass.

## Screenshots and measured budgets

The [Project Manager image index](../screens-after/project-manager/INDEX.md) links 30 loaded 1440×900, 1024×768 and 390×844 PNGs: risk entry, flagged activity, staffing, flagged staffing, candidate comparison, saved replacement, Projects, Progress, Chief Editors and edit requests. The browser capture asserts `documentElement.scrollWidth - innerWidth ≤ 1px` for every image. The responsive staffing list has one decision panel and no repeated mobile row form.

| Path | Measured actions | Target | Evidence |
| --- | ---: | ---: | --- |
| Home → risk signal | 0; flag visible on load | ≤1 | Loaded risk screenshot and browser assertion |
| Home → candidate load and other work | 2 clicks: Staffing desk, candidate | ≤2 | Browser comparison state |
| Home → replacement saved | 3 clicks: Staffing desk, candidate, Replace | ≤4 | Browser write-through and saved state |
| Home risk → underlying activity | 1 click | ≤1 | Browser flagged-card drill-down |

Typing, scrolling and network waits are excluded per `04-ux-rules.md`. The demo candidate had no other current assigned activity; the unit test verifies the displayed other-work row when one exists. The browser test verifies that the real empty-load state is explicit.

## Decisions, backlog and next stage

Candidate open-load counts are only for activities in the manager's projects; the other-work list may include closed assignments and is labeled accordingly. It is not calendar availability. The manager progress API has only the latest weekly estimate, so a dated trend chart remains in `BACKLOG.md`. The existing Chief Editor and request flows are retained on their dedicated routes. Stage 04 owns final before/after pair comparison and remaining cross-role screenshots.
