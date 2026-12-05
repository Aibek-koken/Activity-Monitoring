# UX refactor decisions

## EL-UX-00

- Keep Inter, as required by `docs/DESIGN.md`; use its weight and spacing for hierarchy. The signature is a continuous dark ink navigation rail beside a pale editorial work sheet, with teal reserved for state and action.
- Keep the existing route hierarchy and role-specific page forms. Add one shared context line to the shell so nested and main views have a consistent location cue.
- Remove the duplicate top-bar navigation toggle. The sidebar control remains keyboard accessible and resolves the baseline ambiguous-button test.
- Keep `null` as unknown in the new quantity presentation helper; never turn it into zero. Existing role pages still contain older formatters and will be reconciled when their role work is refined.
- Freeze the before capture behind `UX_CAPTURE_BASELINE=1`; the normal browser gate cannot overwrite it.

## EL-UX-01

- Keep the two translator routes. List search, assignment, status and date filters remain in the URL and are copied into detail/back links. Status is visible beside the role filter; dates remain in More filters.
- Treat the summary's translated volume as the signed-in translator's logged pages, never activity completion. Show weekly remaining, unfinished rework and total as separate values; absent values are shown as not set or not reported.
- Put the lifecycle action, then the weekly estimate, then the daily entry above history. Deep links land directly on the form or correction panel. A general daily reminder selects an active assignment with no record today.
- Keep the existing server authorization and one-time edit-request path. The UI also refuses to submit an old-record update without an approved request.
- Use a read-only intercepted response for correction screenshots because the disposable demo database has a historical correction notification but no open correction review. The fixture is labeled in the screenshot index.
- Run multiple write-through Playwright spec files with a fresh disposable database per file and one worker. Sprint 3 and Sprint 4 both change seeded activities, so the combined gate must not share their mutated state.

## EL-UX-02

- Use the existing unfiltered, paged Chief Editor review endpoint with `size=1` for the cross-project next-review shortcut. The same ownership-scoped endpoint already orders open submissions newest first; this adds one bounded request, not one request per project. Project selection, search, version filter and pagination remain in their existing route.
- Put the next open review before weekly availability on both desktop and mobile. The workload response remains the authority for whole-queue known hours, unscored count and saved availability; a partial forecast says only the known hours fit.
- Preserve the original PDF and DOCX files. PDF marks stay linked between page and list. DOCX remains download-only with textual feedback and correction pages. Mobile PDF reading, time and decision are supported; precise drawing is described as better on a larger screen.
- Confirm Approve and Return before the existing decision mutation. Return validation still requires feedback and correction page numbers. A closed route renders its result and downloads without edit controls; the backend remains authoritative for immutability.
- Use exact viewport screenshots for long PDF review pages. Chromium's full-page capture repeated the sticky header in a mobile image; marks and decision have separate 390px evidence.

## EL-UX-03

- Make `/project-manager` the risk-first command center and retain `/project-manager/monitoring` as a compatible route. Move Staffing to `/project-manager/staffing`; keep Projects, Chief Editors, Progress and Edit requests as direct routes. Set the root Monitoring navigation to exact matching.
- Show one selected activity at a time in Staffing. The left activity list is compact on mobile; the right decision desk joins identity, planned dates, current team, reported hours/volume, remaining and estimated-total snapshot, rework and replacement candidates. Candidate cards show API open-assignment counts; selection reveals assigned work from the manager dashboard before replacement. The count is scoped to the manager's projects, not a calendar or time-off measure.
- Keep existing replacement, initial team, supporting translator, additional Chief Editor, review transfer and one-time edit approval mutations. A successful 200 response with no body now resolves normally in the shared request parser; the browser pass found this during replacement.
- Sort high-severity activities first, preserve backend signal messages and percentages rather than derive new ones, and keep flag rules in a disclosure below the risk list. No historical chart is drawn from the latest-only estimate response.
- Keep reported translated volume and rework separate, with units and unknown values intact. Do not add mixed-unit totals or combine unscored review load with known checking hours.

## EL-UX-04

- Follow a real disposable PDF through both review cycles, capture returned and approved read-only states, then inspect manager progress after approval. Keep the existing API mutations and security checks unchanged.
- Put Activity Progress in the manager home action list. This makes the post-approval reporting destination visible from the command center, in line with the shared navigation.
- Show notification receipt instants in Asia/Almaty and manager edit-request states as explicit user-facing decisions. Keep date-only work record values as date-only values.
- Isolate every Playwright spec file in its own disposable database for the full matrix. This preserves seeded activity IDs and makes write-through specs independent. The launcher handles an empty options array in Bash 3.2 and waits for the transactional demo seed before browser sign-in; Actuator health alone can answer before those rows commit.
- Keep PDF as the live integration document. DOCX remains download-only and is listed as unverified browser evidence, not claimed as a live pass.
