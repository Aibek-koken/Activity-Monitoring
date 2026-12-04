# Project Manager target

Jobs: projects/activities and team [US-24, US-27–US-31]; progress, estimated total and risk [US-32–US-36]; review edit requests [US-07, S4-D].

## Map and current → target

`Monitoring / home → project → activity → staffing/team`; adjacent screens: progress, Chief Editors, edit requests [US-24, US-27–US-35]. Reuse existing routes. Make the monitoring view the entry view or show its risk summary at the current `/project-manager` entry; preserve staffing as a dedicated navigation item. This is a routing/layout decision for Sprint 3 [US-29, US-34–US-35].

| Existing | Target and reason |
| --- | --- |
| Staffing home with three tabs | Separate task-oriented availability/workload/editor views while keeping existing route and mutations. Show candidate workload beside the assignment decision [US-27–US-31]. |
| Projects list/create | Keep; searchable list leads to project detail [US-24]. |
| Project detail/create activity | Keep hierarchy and put project state/editor before create form [US-24, US-27]. |
| Activity detail/team | Keep; show responsible person, supporting team and planned dates together [US-27–US-30]. |
| Activity Progress | Link directly from activity rows and risk flags; preserve reporting completeness [US-32–US-33]. |
| Monitoring | Bring flagged activities and people to first view; evidence/drill-down on selection [US-34–US-35]. |
| Chief Editors | Keep project assignment, candidate capacity and open review transfer with confirmation [US-31]. |
| Edit requests | Keep separate review queue and decision [US-07, S4-D]. |

## Screen specs

**Monitoring/home**: flagged activity identity, project, reason and known estimate change; performance rows with source counts and period; a direct activity link. Source: `ProjectManagerMonitoringPage.tsx` and existing manager API. Empty state says no flagged items, not no activity data. At 390px show flag reason before dense metrics [US-34–US-35].

**Projects and activity**: searchable project list, project detail's activity rows and create forms. Show project/activity name, number, status, planned dates, responsible translator and Chief Editor. Source: `ManagerProjectsPage.tsx`, `ManagerProjectDetailPage.tsx`, `ManagerActivityDetailPage.tsx` [US-24, US-27].

**Staffing**: one selected activity/person context, open assignments and role labels, availability definition, candidate list and Replace action. `ProjectManagerDashboardPage.tsx` currently provides these data but separates them into tabs. Call the metric “No open assignment in your projects” when that is what the API means; do not promise calendar availability. At 390px use a compact activity row that opens staffing details instead of repeating a large replacement form per row [US-28–US-30].

**Progress**: `ManagerActivityProgress.workedHours`, `translatedVolume`, `reworkVolume`, counts of known/missing hours, `latestEstimate.remainingVolume`, `estimatedTotalVolume`, `weekStartDate`; label `volumeUnit`. Source: `types/manager-progress.ts`, `ProjectManagerProgressPage.tsx`. Unknown must not render as zero [US-32–US-33, US-36].

**Chief Editors and requests**: preserve assigned/candidate workload, open-review transfer, confirmation and request reason/approve/decline. Source: `types/manager-editor.ts`, `ProjectManagerEditorsPage.tsx`, `ProjectManagerRequestsPage.tsx` [US-31, US-07].

## Target paths and gaps

Home risk item = 0 actions to see, 1 to open evidence [US-34]. Home → staffing → selected candidate context = ≤2 [US-28–US-29]. Home → activity → replacement choice → Replace = ≤3 [US-30]. Existing manager progress API already carries estimate snapshot and units. A true future-period availability claim needs schedule/time-off data that this API does not have; do not design a new endpoint as part of this UX refactor [US-28]. A line chart of historical estimated total needs a time series; current `latestEstimate` alone is insufficient, so keep it in backlog unless an existing history API provides those snapshots [US-33].
