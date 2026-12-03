# Sprint 6 — Manager support and progress

Status: implemented locally for the three stories shown in the supplied screenshot (US-29 to US-31), plus US-34 to US-36 (monitoring and units). Build and automated checks could not be run in the provided environment.

## Delivered scope

| Story | Result |
| --- | --- |
| US-29 Assign Additional Chief Editor | A Project Manager can add an assisting Chief Editor to one of their projects. The responsible editor stays assigned. The backend only offers editors assigned to another project when their declared weekly availability exceeds their open review hours and every open review has an estimate. The manager can transfer an individual open review to an assigned editor; closed reviews cannot move. Each transfer records the manager, previous editor, new editor, and timestamp. |
| US-30 View Activity Progress | On the staffing page, a manager can expand any activity to see recorded work hours, total recorded translation volume, latest remaining volume, date of that estimate, and number of work records. Unknown hours or estimates remain “No data.” |
| US-31 View Estimated Total Work | The manager sees actual recorded volume alongside the estimated full volume. The full estimate is the completed-volume snapshot plus remaining volume captured when the weekly estimate was saved. Existing weekly estimates have no snapshot and are shown as unavailable rather than recomputed from today's records. |
| US-34 Detect Problematic Activities | A manager sees open activities flagged when the weekly estimated total keeps growing, when no work is recorded a week after assignment, or when progress against the latest estimated total is very low after two weeks. Each flag explains itself with numbers; thresholds are returned by the API and shown on the page. |
| US-35 Monitor Translator Performance | A manager sees translators with frequent correction requests / many pages sent back, and translators working well below the team median pace. Missing data (fewer than 8 timed hours, fewer than 2 decided reviews, no peer) is shown as "not enough data" instead of a guess. |
| US-36 units | Activities carry a structured volume unit type (`PAGES`, `WORDS`, `CHARACTERS`, `LINES`; V15, default pages). Manager progress and monitoring screens label volumes with the activity's unit, and pace is only compared within one unit. **Interpretation:** the workbook row says only "divide the names of the elements into structured types of elements"; it was read as unit-of-measure types. |

## Data and access rules

- Manager reads and writes verify project ownership on the backend; activity progress is scoped directly to the authenticated manager.
- Editor assignment is always assisting. It does not remove or replace the responsible editor.
- Review transfers lock the review row, require it to remain open, and commit the new reviewer with its audit record in one transaction.
- Flyway V14 follows the V10–V13 slots reserved for unfinished Sprint 5 work. Its snapshot-column addition is idempotent to accommodate the earlier Sprint 5 progress migration when that work is integrated.
- Work volume is the sum of submitted activity records. The current assignment model has no exclusive text ranges, so two translators may report overlapping pages. The manager screen states this limitation.
- Time totals include known hours only. Editors with an open review missing an estimate are treated as unknown capacity.

## Monitoring limitations (US-34 to US-36)

- Reviews carry no translator, so correction results are attributed to the activity's current responsible translator; a replaced translator's earlier reviews move with the activity.
- Page counts to redo are physical pages, so the redo percentage is calculated only for page-unit activities.
- Translator-facing forms and PDF review screens remain page-based; the unit type currently affects manager views only. There is no UI to change an activity's unit yet (project/activity creation is still planned).
- Thresholds are code constants in `ProjectMonitoringService`, not per-project settings.

## Verification

- `ProjectMonitoringServiceIntegrationTest` and `ProjectManagerMonitoringPage.test.tsx` were added but not run. The monitoring service logic was executed outside Spring with stub repositories against the same scenarios and passed; JPQL queries, Flyway V15 and the UI still need a real run.
- Automated checks were not run: Maven is not installed, the available Java runtime is Java 8 while the project targets Java 17, and npm plus installed frontend packages are unavailable in PATH/workspace (Node.js 24 is present).
- PostgreSQL migration and browser flow remain to be exercised in an environment with Java 17, Maven, Node.js/npm, and PostgreSQL.
