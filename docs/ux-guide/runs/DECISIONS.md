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

## Owner-directive v2 (2026-12-05)

- D1 supersedes the earlier shell: one `--sidebar-w` (256/64/0), brand block inside the sidebar, 44×44 top-bar toggle, off-canvas below 1024 with focus trap. The translator has no sidebar because its only main screen is the assigned list.
- D2 supersedes the tree navigation: Chief Editor sidebar is Review queue / Workload / My projects with live indicators; Project Manager navigation is flat and merges Activity Progress + Monitoring. No current-record node exists anywhere.
- D3: page location is a canonical breadcrumb plus a deterministic Back link; the top bar never renders a page title. Mobile shows Back only.
- D4: feedback is a provider-level live region with `data-flash` badges; key mutations are wired. A scanner that fails unwrapped call sites was not written (backlog).
- D4a: Undo is DEFERRED for notification/mark/supporting-translator removal and INVERSE for estimate, checking time, availability, project name, activity details and mark edit. Everything else is NONE with a reason in `UNDO_MATRIX.md`.
- D5: translator activity and PM project/activity are route-backed sections. The list row still opens the activity overview; the weekly-version budget is therefore a measured miss (4 vs ≤3) and is logged instead of hidden.
- D8: the old workbench strip was replaced by a persistent side panel; at ≤1024 it becomes a bottom sheet opened by the sticky mark/Decide bar.
- D10: `ActivityLabel` is the only activity identity component; status labels come from `activityStatusLabels`; `displayQuantity(null)` now renders “Not reported” instead of “Unknown”. A locale-native date placeholder is accepted; helper text gives an ISO example (no custom picker, no dependency).
- The old `ManagerProjectDetailPage` and the old activity-management route are left in the tree but unrouted; deleting historical user work was avoided.

## Owner visual follow-up (2026-12-05 15:16–15:21)

- `/project-manager` is risk-only. The duplicate Projects block was removed, and Translator performance moved to `/project-manager/performance` with its own nav item. This keeps three unrelated functions off one scrolling page.
- The rail brand block renders the logo mark only; the wordmark is `display:none` in rail mode. This fixes the clipped “EasyLang” text.
- The translator filter row uses one 40 px control height (44 px at ≤640) for search, select, segmented role control, More filters and Clear filters. The Clear action moved into the grid so it shares the baseline.
- Notification actions are chip links with a 34 px height and centred flex alignment; they no longer sit on different baselines.
- The performance table uses fixed column widths so Assessment fits at 1440 without horizontal scrolling.
- Vivid palette: teal gradient primary, teal/mint accents, blue/green/violet/amber/rose status pills, tinted summary strips, coloured metric tops and a tri-colour page rule. Contrast was checked for the new text/background pairs (≥4.5:1 for normal text).

## White canvas follow-up (2026-12-05)

- The page background is pure white (`#ffffff`); the earlier ambient gradient was removed. Cards remain white, while actions and data components carry the colour.
- Primary buttons use a saturated cyan-teal gradient with dark ink text for contrast. Secondary buttons use a bright teal border. Status chips, summary strips, metric cards, filter chips and page rules use the vivid blue/green/violet/amber/rose palette.
- Risk cards are tinted by severity (rose for high, amber for watch) and their action links are teal chips.

## Component elevation (2026-12-05)

- Cards and list containers on the white canvas use a light teal border plus a soft two-layer shadow, so they no longer blend into the page.
- Translator activity rows and editor queue rows are grouped in elevated list cards; editor and monitoring rows also get a card treatment of their own.
- The duplicate “Next open review” block was removed from the editor queue; the “Open next version” action and the first queue row already carry that review, and the queue now starts higher.

## Reference-aligned visual system (2026-12-05)

- Replaced the five-colour vivid pass with the owner-supplied portal reference: near-black sidebar, indigo primary/selected state, gold brand mark, white cards with thin grey borders and a very soft shadow, and grey secondary buttons.
- Colour is now mostly carried by small surfaces: pastel status chips (blue/green/red/amber/violet), pale icon tiles, the indigo selected nav item and the indigo primary action. No page-wide gradients or rainbow rules remain.
- Cards and list rows use a 1px #e5e7eb border with a soft two-layer shadow so they separate from the white canvas without becoming heavy.

## Stronger outlines (2026-12-05)

- Card borders were increased from the very light `#e5e7eb` to `#cfd7e3`/`#cbd4e1`, and the soft shadow gained a second, more visible layer.
- The Chief Editors summary tiles and editor cards were added to the elevated-card group; the editor review list items became individual bordered cards.
- Activity rows now have a clearer separator and hover state inside the list card.

## Priority in lists and shared search field (2026-12-05)

- Staffing’s activity list now shows High priority / Watch chips, a priority filter, a high-priority count, and sorts high-risk activities first. The default selection is the first visible high-priority activity.
- Activity monitoring already sorted risk first; its list now names the priority and the triggering signal in the row, so a manager does not have to open every activity.
- All search fields use the shared `FilterSearch` pattern with the search icon and the same 40 px border/radius as selects. The Projects list search was migrated too.
- The selected activity status in Staffing uses the shared `StatusBadge`, so its colours match the rest of the product.
