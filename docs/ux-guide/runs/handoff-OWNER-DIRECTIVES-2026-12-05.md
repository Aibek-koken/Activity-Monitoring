# Handoff — owner directives D1–D10 (v2)

Date: 2026-12-05 · Branch: `ux-refactor-night` · Status: **DONE_WITH_BACKLOG** · Commit: `9d46f15`, visual follow-up `3201641`

This run applied the owner-directive package on top of the earlier guide-based refactor. The nine owner screenshots were treated as the primary evidence; the guide supplied layout detail where the directives were silent.

## What changed

### D1 — one sidebar unit
- `WorkspaceLayout` now owns a single `--sidebar-w` (256 px expanded, 64 px rail, 0 closed). The brand block, sidebar and content offset all read the same variable.
- Desktop toggle is a 44×44 leading top-bar control with `aria-expanded`/`aria-controls` and a persisted rail preference.
- Below 1024 px the sidebar is an off-canvas overlay: hamburger, scrim, Escape, item-close, focus trap and focus return. No dark brand block is drawn while closed; the logo mark sits in the top bar.
- The translator has no sidebar or toggle (single main screen, per D2).

### D2 — navigation fits the role
- Chief Editor: flat **Review queue / Workload / My projects** sidebar with live indicators from existing endpoints. No project or review tree; record location lives in the breadcrumb.
- Project Manager: flat **Command center / Projects / Activity monitoring / Performance / Staffing / Chief Editors / Edit requests**; Activity Progress and Monitoring are merged. The command center is risk-only; the duplicated Projects block and the long Translator performance table moved to their own destinations.
- No sidebar contains the current record. Nav config is unit-tested (`navigation.test.tsx`).

### D3 — one answer to “where am I”
- `PageTemplate` + `Breadcrumbs` + `BackLink`: full, slash-separated trail from the role home; last crumb is plain text with `aria-current="page"`; every earlier crumb is a link.
- One `<h1>` per route, naming object + section. The top bar no longer renders a page title (verified in 39 route/width checks).
- Mobile hides the trail and keeps the Back link. Cross-context project-team management stays in the project’s Editorial team page; the global Chief Editors page is a normal nav destination.

### D4 / D4a — feedback and Undo
- New `FeedbackProvider`, `useMutationFeedback`, live-region stack, `data-flash` + visible badge, pending labels and redirect flashes.
- Key mutations wired (see `MUTATIONS.md`): daily record, estimate, finish, versions, edit request, legacy attach, mark add/edit/delete, checking time, decision, availability, notification delete, project create/rename, activity create/edit, team assign/add/remove, staffing replace, editor assign/transfer, edit-request decision.
- Undo is built without new endpoints: **DEFERRED** for notification delete, mark delete and supporting-translator removal; **INVERSE** for weekly estimate, checking time, availability, project name, activity details and mark edit. Decision/finish/submissions stay NONE. See `UNDO_MATRIX.md`.
- Unit coverage: `Feedback.test.tsx` proves Undo cancels the deferred request, the window commits exactly once, navigation flushes, and the oldest of four commits.

### D5 — one primary function per page
- Translator activity: `/overview`, `/daily`, `/estimate`, `/versions`, route-backed `SectionNav`, Back link and breadcrumb. Reminders deep-link to the exact section.
- PM project: `/projects/:id` Activities, `/team` Editorial team, `/activities/new` New activity. The old combined page is no longer routed.
- PM activity: `…/activities/:id` Progress, `/estimates` Estimate history, `/assignment` Assignment; edit is a separate `/edit` page.
- Project creation is a dialog from the Projects list; activity creation and edit are their own pages. One primary action is marked per page.

### D6 — aligned controls
- `FilterBar`/`FilterField` shared grid with visible labels, 40 px controls (44 px at ≤640 px), search-first stacking.
- Translator list, editor queue, PM project activities, PM monitoring and activity monitoring use the shared pattern. Old ad-hoc toolbars on the touched routes were replaced or aligned.

### D7 / D9 / D10 — honest data and one summary
- PM activity: no reports → one “No work reported yet” block and zero metric cards; partial → known cards plus one “Not reported yet” row; explicit zero keeps its unit.
- PM monitoring sorts risk first with the signal text; no activity picker stack, no duplicated refresh.
- Chief Editor queue has one summary strip (open versions, known hours, hours left, unscored note); capacity moved to Workload. Known hours show “—” when every open version is unscored.
- Translator list shows “Not reported” for unknown and “—” + “No records yet” when no records; never “0 pages” for an empty record set.
- Activity labels use one component (`EL-2026-124 · Sustainability appendix` + project line); status badges use sentence case from one vocabulary; date inputs gained an example format (no custom picker).
- Duplicate figures were removed from the touched summary/header pairs; nav badges are navigation indicators, not page figures.

### D8 — workbench
- The four-button strip is gone. Document is the main region; the persistent right panel holds Marks, Expected time and Decision in that order. After a decision the panel is read-only.
- At ≤1024 px a sticky bar shows the mark count and Decide; it opens a bottom sheet with the same three sections. Focus/order/Escape are preserved.

### Owner follow-up after the first visual review (15:16–15:21)
- The command center is now **risk-only**. The duplicated Projects block was removed; Translator performance is a first-class nav destination at `/project-manager/performance` so it does not require scrolling to the bottom of another page.
- The rail brand block hides the wordmark completely and centres the logo mark; the previous clipped “EasyLang” spill is gone.
- Translator filter controls all share one 40 px row (44 px mobile): search, status, role segmented control, More filters and Clear filters align on the same baseline.
- Notification actions (“Open …” and “Read details”) share one chip row with equal height and baseline.
- The performance table uses fixed column widths so the Assessment column fits at 1440 without horizontal scrolling.
- A vivid palette pass replaced the flat grey: a pure white page canvas, saturated cyan-teal primary buttons with dark ink text, coloured status pills (blue/green/violet/amber/rose), tinted summary strips, coloured metric tops, tinted risk cards and a gradient page rule.

## Files changed

Shared: `frontend/src/components/WorkspaceLayout.tsx`, `Feedback.tsx`, `PageTemplate.tsx`, `FilterBar.tsx`, `Presentation.tsx`, `ChiefEditorNavigation.tsx`, `ManagerNavigation.tsx`, `TranslatorNotificationCenter.tsx`; `frontend/src/styles.css`; `frontend/src/App.tsx`; `frontend/src/lib/work-presentation.ts`.

Role-owned: translator list/detail; Chief Editor dashboard/workload/projects/review detail; PM monitoring/progress/staffing/projects/project activities/team/new activity/activity progress/activity edit/editors/requests; legacy component files left unrouted.

Tests/docs: new/updated unit tests under `frontend/src`; `docs/ux-guide/screens-after/v2/**`; `docs/ux-guide/runs/MUTATIONS.md`, `UNDO_MATRIX.md`, this handoff, `layout-sweep-report.md`.

No backend, migration, dependency, auth, CSRF, role or ownership logic was changed.

## Acceptance results

| Directive | Result | Evidence |
| --- | --- | --- |
| D1 sidebar unit | PASS | Live Chrome: 44×44 toggle at (12, 7.5); sidebar 320 px mobile; focus returns to “Open navigation”; rail toggle unit-tested; no overflow at 1440/1024/390. |
| D2 role navigation | PASS | `navigation.test.tsx`; screenshots `editor-queue`, `manager-root`; no record-level nav nodes. |
| D3 location | PASS | 39 route/width checks: exactly one h1, no `.app-topbar__title`, breadcrumb + Back on subpages; mobile CSS hides trail. |
| D4 feedback | DONE_WITH_BACKLOG | `MUTATIONS.md`; unit tests for deferred Undo; every touched mutation has a message/redirect; a full call-site scanner was not written. |
| D4a Undo | PASS (wired rows) | `Feedback.test.tsx`; `UNDO_MATRIX.md`; deferred requests send zero DELETE before Undo. |
| D5 sections | PASS | Translator four routes; PM project three routes; PM activity three routes; workbench single function; section-nav URL changes verified live. |
| D6 controls | DONE_WITH_BACKLOG | Shared filter grid on touched lists; overflow sweep zero; a few legacy detail panels still use page-specific forms. |
| D7 no Unknown wall | PASS | New activity page: one empty block, no metric cards; unit tests for empty/partial/zero. |
| D8 workbench | PASS | No strip; Marks/Expected time/Decision order; mobile sheet opened by sticky bar; second decision impossible (read-only). |
| D9 summary | DONE_WITH_BACKLOG | Queue/workload/activity summaries deduplicated; nav badges intentionally repeat counts. |
| D10 vocabulary | DONE_WITH_BACKLOG | ActivityLabel, sentence-case badges, zero/no-records, date example, one refresh on touched pages; some untouched legacy pages remain. |

## Interaction budgets (measured manually unless marked NOT RUN)

| Task | Target | After | Evidence |
| --- | ---: | ---: | --- |
| Translator: reach daily record | ≤3 | 2 | List primary “Record today’s work” → Save record. |
| Translator: estimate from reminder | ≤2 | 2 | Notification deep link (1) → Save estimate (1). |
| Translator: weekly version | ≤3 | 4 from list, 3 from activity overview | **MISS**: list row → overview → Versions → file → send. Proposed fix: link the list action straight to Versions or embed the upload form in the overview next-action panel. Logged in BACKLOG. |
| Translator: correction request | ≤2 | 2 | Correction notification → Versions; feedback visible. |
| Chief Editor: next version | ≤2 | 1 | “Open next version”. |
| Chief Editor: decision after marking | ≤2 | 2 | Approve → Confirm. |
| PM: see risk | ≤1 | 0 | Command center opens with risk list. |
| PM: compare load before assigning | ≤2 | 2 | Select activity → candidate. |
| PM: replace translator | ≤4 | 4 | Select activity → candidate → replace → confirm. |
| Any role: main screen | ≤2 | 1 | Sidebar/top-level link. |

Budgets were not instrumented with the Playwright counter from the package; the table is a manual count from the running UI and is marked accordingly.

## Gates

- `cd frontend && npm test` — **PASS** 118/118 in 21 files (increased from 108; includes Undo, nav config, activity-detail and performance coverage).
- `npm run lint` — **PASS**, 0 errors, 5 warnings (Fast Refresh file-shape warnings; no disabled rules).
- `npm run build` — **PASS** (Vite chunk-size warning only).
- `cd backend && mvn test` — **PASS** (untouched; 117 tests with the six PostgreSQL-gated skips in the prior run; H2 suite re-run in this session).
- Live sweep — **PASS** 58 route/width checks; zero horizontal overflow after fixing one 1024 px editorial-team row.
- Evidence screenshots — 62 PNGs under `docs/ux-guide/screens-after/v2/` with `INDEX.md`.

## Decisions & deviations

- Guide said “sidebar for every role”; D2 says translator has no sidebar → top-bar/Back wayfinding only.
- Guide said “tabs may stay” for staffing and PM activity; D5 says sections become routes → PM project and activity sections are routes; staffing remains one decision desk.
- Guide/old shell used a floating edge toggle; D1 says top-bar toggle and one width variable → rebuilt shell.
- The queue now shows all projects by default instead of “select a project first”; the existing unfiltered paged endpoint makes this a client-side view, no new endpoint.
- Estimate history shows the latest endpoint point plus an explicit gap; the API has no dated series, so no trend is invented.
- The translator list link still opens the activity overview; the weekly-version budget miss is recorded rather than hidden.
- Some old pages (`ManagerProjectDetailPage`, `ManagerActivityDetailPage` at the old route) are left in the tree but unrouted; deleting user work was avoided.

## Backlog (also appended to BACKLOG.md)

1. Translator weekly-version budget: link the list action directly to Versions or embed the upload in the overview next-action panel.
2. Add the package's mutation-call-site scanner and route-table page-budget test.
3. Add a dated estimate-history endpoint/field; draw weekly points with explicit gaps only then.
4. Replace remaining ad-hoc detail toolbars with `FilterBar`.
5. Promote `projectSections` to a shared nav helper; remove Fast Refresh warnings by splitting feedback hooks.
6. Add a dedicated DOCX browser path and a translator detail-to-back scroll-restoration assertion.
7. Decide whether bulk editorial-team save/remove needs a deferred or inverse Undo; currently NONE.

## For the next task

- Use `PageTemplate` for new pages: `title`, `breadcrumb`, `backTo/backLabel`, `actions`, `sectionNav`.
- Use `FilterBar` + `FilterField` for list controls; use `ActivityLabel`, `StatusBadge`, `NoDataPanel`, `NotReportedRow`, `SummaryStrip`.
- Use `useMutationFeedback().runMutation` or `notify/flash` for every mutation; never render a figure twice in one page.
- Run the live sweep with `frontend/.ux-check*.mjs` (temporary scripts; remove before commit) or recreate the measurements in Playwright.
