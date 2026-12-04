# Current UI audit

Evidence: `frontend/src/App.tsx` is the route inventory; paths below refer to files in `frontend/src/pages/` unless otherwise noted. Representative live images are under `audit-screens/`. Counts assume a logged-in user at the role's home and exclude typing, as requested; they describe visible code paths, not timed user trials.

## Route and content inventory

| Route | Sections, data and actions | Story |
| --- | --- | --- |
| `/login` | Email/password, generic failure, demo role picker; sign in | [US-01–US-02] `LoginPage.tsx` |
| `/translator` | Search, responsibility/status/date filters, assignment rows, notification bell; open activity | [US-03, US-05, US-08, US-10] `TranslatorActivitiesPage.tsx` |
| `/translator/activities/:id` | Identity, own volume, pages/rework, daily form/history, weekly estimate, version upload, correction, review history; save/finish/submit | [US-04, US-06–US-14, S4-A, S4-B] `TranslatorActivityDetailPage.tsx` |
| `/chief-editor` | Whole-queue capacity, project picker, filtered project queue; save hours/open version | [US-15–US-16, US-23] `ChiefEditorDashboardPage.tsx` |
| `/chief-editor/reviews/:id` | PDF/DOCX document, linked marks, expected hours, decision, cycles; mark/save/approve/return | [US-17–US-22] `ChiefEditorReviewDetailPage.tsx` |
| `/project-manager` | Staffing tabs: activity workload table, Chief Editors, translator availability; replace/edit team | [US-27–US-31] `ProjectManagerDashboardPage.tsx` |
| `/project-manager/projects` | Search/list and create project | [US-24] `ManagerProjectsPage.tsx` |
| `/project-manager/projects/:id` | Project identity/editor, create activity, activity list | [US-24, US-27] `ManagerProjectDetailPage.tsx` |
| `/project-manager/projects/:id/activities/:id` | Activity details and translation team; edit/assign | [US-24, US-27] `ManagerActivityDetailPage.tsx` |
| `/project-manager/chief-editors` | Assigned editors, candidates and open reviews; assign/transfer with confirmation | [US-31] `ProjectManagerEditorsPage.tsx` |
| `/project-manager/progress` | Activity picker and reported hours/volume/rework/estimate | [US-32–US-33] `ProjectManagerProgressPage.tsx` |
| `/project-manager/monitoring` | Problematic activities and translator performance | [US-34–US-35] `ProjectManagerMonitoringPage.tsx` |
| `/project-manager/requests` | Daily-record edit requests and decisions | [US-07, S4-C, S4-D] `ProjectManagerRequestsPage.tsx` |

Shared shell: top bar, contextual help and role tree in `components/WorkspaceLayout.tsx`, `ManagerNavigation.tsx`, `ChiefEditorNavigation.tsx`; API shapes in `types/` and calls in `lib/api.ts` [US-02].

## Current task paths (code-derived minimum)

| Task from role home | Current path and count | Target |
| --- | --- | ---: |
| Record today's volume [US-05–US-06] | Open activity (1), save record (2) | ≤3 |
| Correct old record [US-07] | Open activity (1), open history (2), request edit (3), submit reason (4), later open/edit/save after approval (at least 3 more); two-session flow | Do not compress approval away; ≤4 for each session |
| Weekly estimate via bell [US-09–US-10] | Bell (1), reminder destination (2), open disclosure (3), save (4) | ≤3 unless direct anchor also opens form |
| Weekly version [US-12, S4-A] | Open activity (1), choose file (2), submit (3) | ≤3 |
| View correction [US-13] | Bell (1), open reminder destination (2) | ≤2 |
| Open editor version [US-15–US-16] | Choose project (1), open version (2) | ≤2 |
| Decide after marks [US-17] | Approve/return (1), confirm/submit if required (2) | ≤2 |
| See risks [US-34] | Monitoring navigation (1) | ≤1 |
| See availability and other work [US-28–US-29] | Availability tab (1), switch to workload (2), select/search person (3) | ≤2 via one contextual surface |
| Replace translator [US-30] | Choose replacement in home table (1), Replace (2) | ≤4, with clearer context |

## Findings

| Severity | Class | Finding and evidence | Story |
| --- | --- | --- | --- |
| P1 | Placement | Manager home is Staffing although risk monitoring is a separate route. `App.tsx`, `ProjectManagerMonitoringPage.tsx` | [US-34–US-35] |
| P1 | Flow | Availability and other assignments require switching Staffing sections; same person cannot be assessed together. `ProjectManagerDashboardPage.tsx` | [US-28–US-29] |
| P1 | Density/layout | Mobile staffing page repeats filters and replacement controls across many tall rows; first rows appear far below the header. `audit-screens/project-manager/03-project-manager-390.png` | [US-29–US-30] |
| P1 | Information | “Available” is based on open activities in owned projects, excluding time off and external assignments; current explanatory copy acknowledges this. `ProjectManagerDashboardPage.tsx` | [US-28] |
| P1 | Flow | Reminder → estimate appears to need an extra disclosure open. `TranslatorActivityDetailPage.tsx` | [US-09–US-10] |
| P1 | Placement | On editor mobile home, capacity form precedes the project choice; next review appears lower. `audit-screens/chief-editor/home-390.png` | [US-16, US-23] |
| P1 | Consistency | Activity information is split among manager staffing, progress, monitoring and project detail. `App.tsx` | [US-24, US-32–US-35] |
| P2 | Density/layout | Translator detail has multiple lifecycle panels and two histories on one page; test action visibility in each state. `TranslatorActivityDetailPage.tsx` | [US-06, US-09, US-12–US-14] |
| P2 | States | Early screenshots show long-lived loading placeholders while aggregate requests resolve; measure real latency before changing the UI. `audit-screens/project-manager/01-project-manager-1440.png` | [US-29, US-32–US-35] |

No P0 was established. Keyboard, contrast and every dialog were not fully measured; they remain acceptance checks, not asserted defects.
