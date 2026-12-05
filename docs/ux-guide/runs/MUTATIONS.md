# Mutation inventory (owner-directive v2)

Every user-visible mutation found in the frontend after the v2 refactor. “Feedback” is the D4 four-part pattern: pending state, object-naming live-region message, flash highlight + badge, and focus/redirect handling. “Undo” refers to D4a.

| Story | Mutation | Call site | Feedback | Undo class |
| --- | --- | --- | --- | --- |
| US-06 | Create daily record | `TranslatorActivityDetailPage.handleRecordSubmit` | Message names activity/date/pages; `daily-entry` flash | NONE — daily-record creation |
| US-07 | Update daily record after PM approval | same handler | Message + flash; one-time approval remains | NONE — one-time approval flow |
| US-07 | Request daily-record edit | `sendEditRequest` | Message names activity/date; history flash | NONE |
| US-09 | Save weekly estimate | `handleEstimateSubmit` | Message names activity and remaining pages; flash | INVERSE — previous current-week value |
| US-11 | Finish activity | `handleFinish` | Message names activity; identity flash | NONE — immutable lifecycle |
| US-12/S4-A | Send weekly version | `handleDocumentSubmit('weekly')` | Message names activity/version; flash | NONE — submission |
| US-12 | Submit final version | `handleDocumentSubmit('submit')` | Receipt + message; identity flash | NONE — submission |
| S4-A | Resubmit corrected version | `handleDocumentSubmit('resubmit')` | Receipt + message; correction flash | NONE — corrected resubmission |
| S4-B | Attach legacy document | `handleLegacyAttachment` | Inline success + status message | NONE |
| US-17 | Add mark | `ChiefEditorReviewDetailPage.createAnnotation` | Message names activity/page; mark flash | NONE — creation |
| US-17 | Edit mark | `saveAnnotation` | Message names activity/page; mark flash | INVERSE — previous comment/replacement/rects |
| US-17 | Delete mark | `deleteAnnotation` | Optimistic removal + Undo message | DEFERRED — DELETE after 10 s |
| US-18 | Save checking time | `saveExpectedTime` | Message names activity and time; panel flash | INVERSE — previous expected hours |
| US-17 | Approve / return review | `decide` | Confirmation dialog, queue notice, read-only result | NONE — immutable decision |
| US-23 | Save weekly availability | `ChiefEditorWorkloadPage.saveAvailability` | Message names hours; summary flash | INVERSE — previous saved value |
| US-08/US-10 | Delete notification | `TranslatorNotificationCenter.remove` | Optimistic removal + Undo message | DEFERRED — DELETE after 10 s |
| US-08 | Mark notification read / all read | `read`, `markAll` | Read state only; no user-visible content mutation | NONE — reversible by reopening? no inverse endpoint |
| US-24 | Create project | `ManagerProjectsPage.create` | Redirect to project with flash badge + message | NONE — no delete endpoint |
| US-24 | Rename project | `ManagerProjectActivitiesPage.saveProject` | Message names old → new; header flash | INVERSE — previous name |
| US-24 | Create activity | `ManagerNewActivityPage.create` | Redirect to Activities with row flash + message | NONE — no delete endpoint |
| US-24 | Edit activity details | `ManagerActivityDetailPage.saveDetails` | Message names activity; identity flash | INVERSE — previous fields |
| US-27 | Assign initial team | `assignTeam` | Message names activity/responsible; team flash | NONE — assignment history/notification |
| US-27 | Remove supporting translator | `removeAssistant` | Optimistic removal + Undo message | DEFERRED — DELETE after 10 s |
| US-27 | Add supporting translator | `addAssistant` | Message names activity/translator; team flash | NONE — assignment history |
| US-30 | Replace responsible translator | `ProjectManagerDashboardPage.replace` | Confirmation + message names activity/translator | NONE — assignment history |
| US-31 | Assign additional Chief Editor | `ProjectManagerEditorsPage.confirm` | Message names editor/project; section flash | NONE — assignment history |
| US-31 | Transfer open review | same handler | Message names review/editor; section flash | NONE — transfer audit |
| US-31 | Save project editorial team | `ManagerEditorStaffing.save` via `ManagerProjectTeamPage.onSaved` | Message names project; team flash | NONE — bulk assignment history |
| S4-D | Approve / decline edit request | `ProjectManagerRequestsPage.decide` | Message names activity/translator; request flash | NONE — one-time decision |
| US-02 | Logout | `WorkspaceLayout.handleLogout` | Pending label; redirect | NONE |
