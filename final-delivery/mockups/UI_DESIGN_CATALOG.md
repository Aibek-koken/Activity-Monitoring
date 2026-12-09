# EasyLang UI Design Catalog

Date: 2026-12-08
Build: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix

## Purpose and status

This catalog presents the implemented EasyLang screens as **current-state reconstructed mockups**. They are real
browser captures of the audited build, not historical Sprint 1–3 Figma/Balsamiq prototypes. The repository
contains no historical design file for those sprints; claiming otherwise would be inaccurate. Earlier
screenshots in `docs/ux-guide/screens-before/` are retained as historical evidence and are explicitly separate.

The teacher requires a public link to the mock-up repository. A local, publish-ready repository is prepared in
`final-delivery/mockups/repository/`. It has an HTML index and copies of the screenshots, with no secrets or real
client data. **No public URL is claimed until the owner approves publication and pushes the repository.** This is
a submission blocker recorded in `../reports/REMAINING_BLOCKERS.md`.

## Screen inventory

| # | Screen | Role | User Story IDs | Purpose | Available actions | Mockup | Implemented UI evidence | Design notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Landing page | Public | — | Explain the product and offer sign-in | Open login; read role summary | `screens/00-landing.png` (if captured) | `/` route, public | Marketing surface; no demo credentials shown |
| 2 | Login | All | US-01, US-02 | Authenticate and route by role | Email/password; show password; quick demo fill | `screens/01-login.png` (if captured) | `LoginPage.tsx`; auth E2E | Generic failure; no email enumeration |
| 3 | Translator — Assigned activities | Translator | US-03, US-05, US-08, US-10 | See assigned work and the next action | Search, filters, open activity, open notifications | `screens/01-translator-activities.png` | `TranslatorActivitiesPage.tsx` | Risk/next-action ordering; URL-backed filters |
| 4 | Translator — Activity overview | Translator | US-04, S4-B, S4-F | Understand identity, personal volume and next step | Section navigation, open versions, review history | `screens/02-translator-activity-overview.png` | `TranslatorActivityDetailPage.tsx` | Remaining vs rework vs total are separate |
| 5 | Translator — Daily record | Translator | US-06, US-07, US-14, S4-C | Record pages/hours/rework | Save (confirm), request edit, history filters | `screens/03-translator-daily.png` | Daily record form; tests | Confirmation before write; one-time edit approval |
| 6 | Translator — Weekly estimate | Translator | US-09, US-10, S4-B | Submit weekly remaining volume | Save estimate (confirm), read history | `screens/04-translator-estimate.png` | Estimate form; tests | Zero is explicit and does not auto-finish |
| 7 | Translator — Versions | Translator | US-11, US-12, US-13, US-14, S4-A, S4-F | Weekly/final upload, corrections, history | Choose file, send weekly, finish, submit, resubmit | `screens/05-translator-versions.png` | `TranslatorActivityDetailPage.tsx`; E2E | DOCX stays download-only; receipt after final |
| 8 | Notifications | Translator | US-08, US-10, US-13, S4-E | Read current and past requests | Open, mark read, read all, delete | `screens/06-notifications.png` (if captured) | `TranslatorNotificationCenter.tsx` | Read does not delete; full context retained |
| 9 | Chief Editor — Assigned projects | Chief Editor | US-15, US-23 | See owned/supporting projects and attention | Search, filter editor/coverage, open queue | `screens/06-chief-editor-projects.png` | `ChiefEditorProjectsPage.tsx` | Responsible vs assisting is prominent |
| 10 | Chief Editor — Review queue | Chief Editor | US-16, US-17, US-18 | Find the next open version | Project/kind/search filters, open review | `screens/07-chief-editor-queue.png` | `ChiefEditorDashboardPage.tsx` | Unscored reviews are separate from known hours |
| 11 | Chief Editor — Review workbench | Chief Editor | US-17, US-18, US-19–22 | Check a PDF and decide | Mark, comment, expected time, approve/return | `screens/08-chief-editor-review.png` | `ChiefEditorReviewDetailPage.tsx`, `PdfReviewViewer.tsx` | One decision; closed review is read-only |
| 12 | Chief Editor — Workload | Chief Editor | US-23 | Compare queue hours with availability | Save weekly hours | `screens/09-chief-editor-workload.png` | `ChiefEditorWorkloadPage.tsx` | No calendar inference; incomplete forecast disclosed |
| 13 | Manager — Command center | Project Manager | US-24, US-28, US-32, S4-D | Risk-first entry point | Open projects, staffing, progress, requests | `screens/10-manager-command-center.png` | `ProjectManagerMonitoringPage.tsx` | Reasons are server-authored |
| 14 | Manager — Projects | Project Manager | US-24, US-25, US-34 | Create and browse owned projects | Create project, search, filter, open | `screens/11-manager-projects.png` | `ManagerProjectsPage.tsx` | Newest first; created row highlighted |
| 15 | Manager — Project detail | Project Manager | US-24, US-25, US-26, US-29, US-34 | Staff and organize a project | Create activity, select volume unit, manage team | `screens/12-manager-project-detail.png` | `ManagerProjectDetailPage.tsx` | Planned dates are not daily records |
| 16 | Manager — Activity progress | Project Manager | US-30, US-31 | See work and estimate history | Read metrics; refresh | `screens/13-manager-activity-progress.png` | `ManagerActivityProgressPage.tsx` | Unknown vs zero; legacy estimate not invented |
| 17 | Manager — Staffing | Project Manager | US-26, US-27, US-28 | Assign, compare availability and replace | Assignments / Availability / People tabs | `screens/14-manager-staffing.png` | `ProjectManagerDashboardPage.tsx` | Derived availability, not time-off |
| 18 | Manager — Chief Editors | Project Manager | US-29 | Share checking work | Assign additional editor, transfer review | `screens/15-manager-chief-editors.png` | `ProjectManagerEditorsPage.tsx` | Transfer is audited; responsible stays |
| 19 | Manager — Activity monitoring | Project Manager | US-32 | Find risk early | Search, filter, open activity | `screens/16-manager-monitoring.png` | `ProjectManagerProgressPage.tsx` | Flags display thresholds |
| 20 | Manager — Performance | Project Manager | US-33 | Identify mistakes/slow pace | Review rows, retry | `screens/17-manager-performance.png` | `ProjectManagerPerformancePage.tsx` | Units are never mixed |
| 21 | Manager — Edit requests | Project Manager | S4-C, S4-D | Decide one-time record edits | Approve/decline with comment | `screens/18-manager-edit-requests.png` | `ProjectManagerRequestsPage.tsx` | One decision; translator notified |
| 22 | Manager — Edit activity | Project Manager | US-24, US-34 | Correct activity details | Edit number/name/dates/volume unit | `screens/19-manager-activity-edit.png` | `ManagerActivityDetailPage.tsx` | Confirmation and unsaved-change guard |
| 23 | Mobile translator list | Translator | US-03, US-05, US-08 | Use the list at 390 px | Same actions, stacked layout | `screens/20-mobile-translator.png` | Responsive CSS | No horizontal overflow |
| 24 | Mobile manager staffing | Project Manager | US-26, US-27 | Use staffing at 390 px | Same actions, stacked rows | `screens/21-mobile-manager-staffing.png` | Responsive CSS | Data labels remain visible |

## Key design decisions

1. **Role-specific navigation.** The Translator and Chief Editor use a compact blue context bar; the Project
   Manager keeps the portfolio sidebar. This reduces cross-role noise and makes the current workspace obvious.
2. **Next action over dashboards.** The translator overview answers “what should I do now?” before showing
   history. The Chief Editor project list sorts attention first.
3. **Honest quantities.** Remaining, rework and estimated total are separate cards. Unknown is a dash/“Not set”,
   never zero. Reported volume is labelled as reported, not verified unique coverage.
4. **Audit-relevant confirmation.** Daily records, estimates, finish, review decisions, replacements and edit
   approvals all require a confirmation or a reason.
5. **Progressive disclosure.** History, filters and advanced options are available without crowding the primary
   action; mobile uses stacked cards and disclosure rows.
6. **Accessibility.** Semantic headings, labelled inputs, live regions for feedback, dialog semantics, a skip
   link and visible keyboard focus are part of the shared shell.

## Evidence and limitations

- Current screenshots: `final-delivery/testing/screenshots/` and `final-delivery/mockups/screens/`.
- Existing historical/current UX research: `docs/ux-guide/` (before/after runs, measured viewports).
- Not captured: a separate landing-page and login screenshot in the Stage 2 run; the login page is covered by
  `frontend/e2e/auth.spec.ts`. Add them to the mock-up repository before publication if a complete gallery is
  required.
- The public mock-up URL is not available yet. Do not put a placeholder URL in the final PDF; use the local path
  and the blocker statement until the owner publishes it.
