# EL-UX-03 Project Manager after images

Loaded viewport screenshots from the disposable demo database, captured at 1440×900, 1024×768 and 390×844. The browser spec asserts no document-level horizontal overflow at each size. The candidate and saved replacement images show the actual write-through path. Historical estimated-total chart points are absent because the progress response has only the latest snapshot.

| Route | State | Stories | Images (1440 / 1024 / 390) |
| --- | --- | --- | --- |
| `/project-manager` | Risk-first entry, flagged activities and evidence links | US-34, US-35 | [1440](risk-home-1440.png) / [1024](risk-home-1024.png) / [390](risk-home-390.png) |
| `/project-manager/projects/:projectId/activities/:activityId` | Flagged activity detail, team and planned dates | US-24, US-27, US-30 | [1440](activity-detail-1440.png) / [1024](activity-detail-1024.png) / [390](activity-detail-390.png) |
| `/project-manager/staffing` | Selected activity, reported work, estimate and replacement candidates | US-28–US-30, US-32, US-33, US-36 | [1440](staffing-1440.png) / [1024](staffing-1024.png) / [390](staffing-390.png) |
| `/project-manager/staffing?activity=:id` | Flagged activity selected with risk signal beside team and reported work | US-30, US-32–US-35 | [1440](flagged-staffing-1440.png) / [1024](flagged-staffing-1024.png) / [390](flagged-staffing-390.png) |
| `/project-manager/staffing` | Candidate selected; other assigned work beside replacement | US-28–US-30 | [1440](candidate-comparison-1440.png) / [1024](candidate-comparison-1024.png) / [390](candidate-comparison-390.png) |
| `/project-manager/staffing` | Responsible replacement saved | US-30 | [1440](replacement-saved-1440.png) / [1024](replacement-saved-1024.png) / [390](replacement-saved-390.png) |
| `/project-manager/projects` | Owned project list and creation | US-24 | [1440](projects-1440.png) / [1024](projects-1024.png) / [390](projects-390.png) |
| `/project-manager/progress` | Activity selection, reported volume, hours, rework and latest estimate | US-32, US-33, US-36 | [1440](progress-1440.png) / [1024](progress-1024.png) / [390](progress-390.png) |
| `/project-manager/chief-editors` | Additional Chief Editor and review transfer workspace | US-31 | [1440](chief-editors-1440.png) / [1024](chief-editors-1024.png) / [390](chief-editors-390.png) |
| `/project-manager/requests` | One-time daily-record edit request decisions | US-07 | [1440](edit-requests-1440.png) / [1024](edit-requests-1024.png) / [390](edit-requests-390.png) |

## EL-UX-04 live handoff

| Route | Loaded state | Stories | Images (1440 / 1024 / 390) |
| --- | --- | --- | --- |
| `/project-manager/requests` | Translator's real reason pending manager approval; one-time decision visible | US-07, S4-C, S4-D | [1440](edit-request-live-1440.png) / [1024](edit-request-live-1024.png) / [390](edit-request-live-390.png) |
| `/project-manager/progress` | Approved final cycle's completed activity selected by number, with reported work and latest estimate | US-22, US-32, US-33 | [1440](approved-progress-live-1440.png) / [1024](approved-progress-live-1024.png) / [390](approved-progress-live-390.png) |

The [390px progress detail](approved-progress-detail-live-390.png) shows the loaded remaining, estimated-total and rework measures below the filter panel.
