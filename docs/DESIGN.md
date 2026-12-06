# Design

Last updated: 2026-12-05

## EL-UX-00 foundation (2026-12-05)

The shared workspace now reads as a translation desk: a continuous ink navigation rail (`--workspace-ink: #173440`), a pale working canvas (`--background: #f0f3f2`), white editable surfaces, ruled separators (`--border: #cfdbd8`), and teal for action/state (`--brand: #117a73`). The visual hierarchy uses Inter Variable with stronger title scale and compact operational rows. The main work area expands to 1440px when space permits; role navigation becomes compact wrapped links on mobile. A context line in `WorkspaceLayout` names the role and current page. The sidebar control is the single navigation show/hide control. The earlier token values and floating-card shell notes below describe the pre-refactor design and are superseded by this section; `frontend/src/styles.css` is the live token source.

The shell keeps the existing page-level workflows, server authorization and data meanings. Quantity presentation distinguishes missing values from measured zero, and manager progress continues to label units and separate reported translation, remaining estimates and rework.

## Translation workflow references

Use the product's own tokens and components. These references guide information hierarchy and workflow, not a literal visual copy.

| Reference | Role in EasyLang | Source |
| --- | --- | --- |
| Lokalise Incoming task widget | **Current translator UI reference.** Lead with the assigned task and the next useful action; keep remaining work and the explicit Done transition understandable. | https://docs.lokalise.com/en/articles/1457148-incoming-task-widget |
| Smartcat My Tasks and translation progress | Future reference for assignment-level versus whole-document progress once EasyLang has an authoritative total scope and collective progress. | https://help.smartcat.com/linguist-content-review-training/ and https://help.smartcat.com/translation-progress/ |
| Phrase Linguist portal | Future reference for denser assigned-job lists, status views, and filtering when the translator workspace grows. | https://support.phrase.com/hc/en-us/articles/5709735838492-Linguist-TMS |

Current product rule: `progress.totalTranslatedVolume` is the signed-in translator's own recorded volume. The weekly remaining estimate belongs to the activity and is set by its responsible translator. No authoritative total-volume target is stored, so do not infer a percentage or imply that the personal volume is the whole activity's progress.

## Tokens

Source of truth is `frontend/src/styles.css`.

- Font: `Inter Variable`, then Inter/system sans-serif fallbacks.
- Canvas/surfaces: `--background: hsl(215 36% 97%)`, `--surface: hsl(0 0% 100%)`, `--surface-subtle: hsl(214 32% 95%)`.
- Text: `--foreground: hsl(215 35% 16%)`, `--muted: hsl(215 14% 42%)`, `--muted-soft: hsl(215 12% 58%)`.
- Borders: `--border: hsl(214 23% 87%)`, `--border-strong: hsl(214 20% 76%)`.
- Primary: `--primary: hsl(215 36% 25%)`, `--primary-hover: hsl(215 39% 19%)`, `--primary-foreground: hsl(0 0% 100%)`.
- Brand accent: `--brand: hsl(170 55% 37%)`, `--brand-soft: hsl(169 44% 92%)`.
- Error/focus: `--danger: hsl(3 66% 43%)`, `--danger-soft: hsl(4 70% 96%)`, `--focus: hsl(211 84% 47%)`.
- Shape/shadow: `--radius-card: 18px`, `--radius-control: 10px`, `--shadow-card: 0 18px 50px hsl(215 38% 20% / 0.09)`.

Landing-only tokens live in `frontend/src/landing.css`: dark slate hero (`--landing-dark`), raised slate panels (`--landing-raised`), translucent white lines (`--landing-line`), soft text (`--landing-soft`), and teal glow (`--landing-glow`).

## Main Components

- `BrandMark` is the shared logo/wordmark.
- `LoginPage` uses an auth card, field groups, password visibility button, alert, primary submit, back-to-landing button, and quick-access role buttons.
- `LandingPage` uses a full-viewport dark hero, monitoring preview, capability blocks, activity flow, role cards, final CTA, and footer.
- `WorkspacePage` remains the protected starter shell for the Project Manager role; the Chief Editor now uses its dedicated dashboard and Review detail pages.
- `TranslatorActivitiesPage` uses the shared left navigation, a restrained page title, search, and a compact All / Responsible / Assisting assignment filter. These quick assignment views keep `FINISHED` activities visible because submission is still the translator's next action, while `UNDER_CHECKING` activities are hidden after handoff; selecting `Under checking` in the status popover reveals them. A filter button opens status and assigned-date controls; there is no top summary-card row.
- `TranslatorNotificationCenter` keeps reminders in a persistent circular bell at the right side of the workspace top bar on both translator pages. Its badge shows the unread count, and the top bar owns the popover's stacking layer so page controls cannot cover it. The popover distinguishes daily-record reminders with teal and a record icon, weekly-estimate reminders with blue and a calendar icon, and correction requests with a warning treatment and file icon; labels repeat the distinction without relying on color. Correction links open the activity at its feedback/re-upload panel. Each item has an explicit action label, opens its target, and becomes read when opened; the header also supports marking all visible reminders read.
- `TranslatorActivityDetailPage` uses a wider working canvas. The activity banner, the three-part pages/rework strip, and the editable daily-record form share one bordered work surface because they are the page's primary context and action. Weekly versions, final submission, and correction re-upload keep bordered next-step panels because they represent consequential version changes. Daily, estimate, and version histories start collapsed. Daily history date filtering does not change the record form or lifetime personal volume.
- `TranslatorReviewHistory` presents immutable weekly/final cycles newest-first with result, feedback, correction pages, marks count, checking estimate, decision time, file metadata, and original/annotated downloads. It exposes one attachment form only for the newest open fileless legacy Review; prior and closed cycles stay read-only.
- `ChiefEditorProjectsPage` is the Chief Editor home. It leads with a workload strip, then an attention-first searchable project list with Chief Editor and coverage filters. Each row shows the responsible editor as a prominent field, supporting editors beneath it, assigned role, open versions, known checking hours, oldest waiting version, and a clear/needs-attention label. Selecting a project opens `/chief-editor/queue?project=...`.
- `ChiefEditorDashboardPage` uses a capacity strip above the cross-project queue. It shows project breadcrumbs and a Back to Projects link, keeps filter controls, and never calls the forecast complete while estimates are missing. Queue rows show activity/project identity, weekly/final kind, cycle, marks, expected-time state, and Almaty submission time.
- The Chief Editor and Translator use a blue top context bar rather than a left sidebar. It names the role and current page; the Chief Editor also gets Projects / Review queue / Workload links with live indicators. The Translator uses the same bar for orientation; its pages already provide Back links to the activity list.
- `ProjectTeamDialog` opens over the current activity with a blurred backdrop. It combines the project editorial team (responsible and supporting Chief Editors) with the activity translation team (responsible replacement and supporting-translator add/remove), so team changes do not lose the activity context.
- `ChiefEditorReviewDetailPage` is a document-first workbench: the submitted PDF and mark tools are the primary column; linked marks, expected time, decision, and earlier cycles are the side panel. The original and generated annotated PDF remain downloadable. Closing replaces all edit controls with a read-only result, expected time, correction pages, decision time, and feedback while retaining the document and marks.
- The Project Manager has a newest-first project list with search, status, and responsible-editor filters. Creating a project stays on the list, highlights the new row in green, and shows a top notification instead of auto-opening settings. Activity creation uses the shared filter-field controls. The shared left tree shows Projects → project → activity, with folder/file icons and collapse controls across the manager's pages. `ProjectManagerDashboardPage` is a three-view Staffing workspace: Assignments (the decision desk), Availability (open assignments and planned-date overlap against a selected activity), and People (searchable account directory with role/status filters, Edit, Deactivate, Reactivate, and Create user). New users can be assigned immediately; role changes are disabled in edit to protect assignments. Availability uses the same conventional filter-bar pattern as the People directory: Search translator, Project, Activity, Availability, and Clear filters. The Project choice narrows the Activity options; the selected activity and its dates remain visible in the comparison context above the table. `ProjectManagerEditorsPage` opens on a project/assigned-editor list before one project's editorial workspace. `ProjectManagerRequestsPage` keeps daily-record edit approvals. All manager pages use the existing workspace tokens and contextual back links only on nested views.
- `WorkspaceLayout` places the top bar across the full viewport, with the EasyLang brand in its left group. The short floating navigation surface below contains the role and tree only. The show/hide control and card share one sticky container so they stay aligned during page scrolling. Place the control immediately beside the card on desktop; when hidden, keep its restore button at the left edge below the header. On mobile, place the control in the card's upper-right corner and reserve room for it; when hidden, keep the restore button below the header without covering page content. Hiding the sidebar lets content use the full centered canvas, and the choice persists across page changes. On wide screens, balance the sidebar with an equal empty column on the right so project lists, review cards, translator work, and manager content sit at the center of the viewport; keep a 16px gap from the sidebar. On narrower desktop screens, use the available content column to avoid overlap. The active root has a teal edge and no filled background. A translator detail nests its activity under Activities; the Chief Editor tree lists all assigned projects and nests the current review cycle under its project. Chevron buttons collapse the tree, while folder/file icons and guide lines show its levels. Moving to a different page or project opens the tree again so the current location is visible. A back link sits above nested-page content; the project queue has no second return control inside its card. The top bar also holds Help, notifications where available, a profile button, and Sign out for every role. Help text explains the current page. On narrow screens, the same tree remains below the top bar in a scrollable compact surface above the page content; at 360px and below, the page title occupies a second header row.
- `FullPageStatus` and `NotFoundPage` provide status/error states.

## UX Rules Already Used

- Keep the application calm, operational, and compact; avoid roadmap/test-status copy in product UI.
- Use semantic CSS variables instead of ad hoc colors.
- Success and error feedback appears at the top of the viewport. A saved row is highlighted indigo; a completed activity is highlighted green. Where a next step exists, the notification links to it.
- Pages with editable forms register unsaved state. Internal links and browser unloads ask before discarding a draft; clean pages navigate without a prompt.
- Use backend roles as the source of truth; frontend guards are only UX.
- Keep login failures generic so the UI does not reveal whether an email exists.
- Show field-level validation for client-detectable input issues.
- Keep focus styles visible with a 3px focus outline.
- Support responsive layouts around mobile, tablet, and desktop widths.
- Respect `prefers-reduced-motion` for non-essential landing animations.
- Preserve list search, assignment role, status, and assigned-date filters in the URL when opening an activity and returning through the sidebar Activities link.
- Align daily-record form inputs on the same row even when the optional-hours label wraps; use fewer columns before the form becomes too narrow.
- Use two native date inputs for exact history ranges; empty bounds are open-ended, an inverted range shows an error, and clearing dates restores all records.
- On narrow screens, show history records as compact stacked rows so the date, volume, work time, and edit action remain visible without horizontal page scrolling.

## Sprint 3 UI

The current translator UI applies the task-first hierarchy seen in Lokalise, Smartcat, and Phrase: activity identity and current state come first, while histories stay secondary. Logging a daily record is the primary active-state task. The weekly estimate disclosure keeps its header compact; the field label and save action communicate what to enter without a repeated explanatory paragraph. Saving 0 enables the separate Finish action. The estimate remains read-only for assistants. At 0 remaining, Finish is visible without opening that disclosure. Once the activity leaves `ASSIGNED`/`IN_PROGRESS`, the current-week control is replaced by collapsible weekly estimate history, avoiding a misleading new-week `No estimate yet` state. In `FINISHED`, Submit is green and actionable only when the project has a responsible Chief Editor; otherwise a neutral disabled panel explains the missing assignment. After submission, work forms disappear and the status is clear.

The activity list keeps search and assignment filtering visible. Reminders live in the persistent top-right notification control instead of occupying list content; a daily reminder opens the activity list and a weekly reminder opens the estimate on its target activity. The activity rows label volume as recorded by the signed-in translator. Histories remain available on demand. Responsive stacking, keyboard focus, and server-owned lifecycle permissions use the existing system.

Weekly estimate history uses one compact line: a Monday-to-Sunday range followed by the last update date and time. The instant is still converted to `Asia/Almaty`, but the redundant timezone label and repeated year are omitted from the visible copy.

## Sprint 4 UI

The Sprint 4 rework follows a document-first editorial desk. The Chief Editor workspace shows the whole-queue capacity strip and a searchable project list. Selecting a project opens only its newest-first version queue; weekly and final versions have distinct labels, and each row shows cycle, marks, estimate state, and submission time. The capacity strip compares known open-queue hours with the editor's saved weekly availability and shows unscored versions separately rather than pretending the forecast is complete.

Review detail uses a two-column workbench. The left side is the submitted document with a PDF.js viewer, text layer, zoom, and highlight/strike/box tools. The right side contains the linked feedback marks, expected time, one decision panel, and earlier cycles. Selecting a mark scrolls to its page; selecting a mark on the page activates its list item. Marks are drafts until the single approval/return decision; then the whole version becomes read-only. The PDF-with-notes download is generated from the original and includes an appended notes page.

The translator detail page leads with the activity state and a three-part pages strip: current-week remaining, unfinished rework, and total remaining. Weekly versions can be sent while daily work continues; final versions remain a separate step after Finish. A correction panel brings feedback, mark count, pages to redo, reviewed-file download, rework progress, and corrected-file upload into one place. The daily form shows a rework-pages field only when a correction is outstanding. Version history keeps weekly/final cycles, feedback, correction pages, marks count, and downloads. The marked-document dialog reuses the same read-only PDF viewer.

On mobile, the workbench becomes one column. The PDF fits the viewport at load, tool labels collapse to icons, and the marks/decision panels stack under the document. All actions remain reachable, focus is visible, and pages do not create horizontal overflow.

Sprint 4 deliberately keeps the original file immutable and does not add direct PDF editing or a fake DOCX preview. DOCX reviews download the file and use the feedback/pages fields; PDF reviews add in-app marks. All surfaces reuse the existing Inter typography, semantic color tokens, border/radius hierarchy, and keyboard focus treatment.

## Notification, approval, and completion refinements

The bell opens retained notification history. Each item has a `Read details` action that opens a dialog with the full message, context, and a separate destination action. Opening marks it read and dims the item; only its Delete action removes it. Past reminders remain visible in history.

An existing daily record shows `Request edit`; the translator enters a reason, and the Project Manager's request page shows the reason and approve/decline actions. An approval unlocks one edit of that record. After final submission, a quiet confirmation screen shows the activity number, checking state or approval, and buttons for activities and the detail/history page. A correction request shows the correction workflow instead.

The Chief Editor lands on a searchable project list, selects a project, then sees its open versions with version-kind and text filters. Review time saved by the editor appears in the translator's checking state. Correction input accepts page numbers and ranges, and the UI shows the derived total. Deleting a mark asks for confirmation and offers a local browser preference to skip the prompt next time. Exported PDF highlights use a translucent yellow so the text stays legible.

## December 3 workspace refresh

The workspace now uses a two-column desktop shell with a toolbar navigation toggle and compact sidebar. Content uses the available width; mobile navigation stacks above it. Manager project trees expand in the active project section. The Staffing screen opens directly on its working content. Project and activity back links show the current project name. Existing semantic tokens and internal forms remain the design foundation. Entrance motion respects reduced-motion preferences. This supersedes the earlier balanced three-column shell and external sidebar-toggle placement.
