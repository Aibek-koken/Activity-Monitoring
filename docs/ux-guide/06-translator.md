# Translator target

Jobs: find assigned text [US-03–US-05]; record and correct daily work [US-06–US-08]; report remaining pages and finish [US-09–US-11]; send weekly/final files and handle corrections [US-12–US-14, S4-A, S4-B]. Existing notification history, edit request and receipt stay available [S4-C, S4-E, S4-F].

## Screen map

`Activities / home → Activity work → {daily history, estimate history, version history, correction, edit request dialog}` [US-03–US-14]. Keep the existing two routes; avoid new pages.

| Current section | Target | Reason |
| --- | --- | --- |
| List search and responsibility filters | Keep, with saved URL state | Find number/name quickly [US-03, US-05] |
| Notification bell | Keep; link opens the relevant action, not merely the top of detail | Reminders/correction [US-08, US-10, US-13] |
| Activity header and pages strip | Merge into one identity/state summary | Distinguish own volume, weekly remaining, rework [US-04, US-09, S4-B] |
| Daily form | Keep immediately after state and next action | Fast entry [US-06] |
| Weekly estimate | Move beside the next-action region when due; otherwise keep collapsed history | Fewer reminder steps [US-09–US-10] |
| Weekly/final upload and correction | Show the one state-appropriate primary panel; preserve separate weekly/final rules | No competing actions [US-12–US-14, S4-A] |
| Daily/estimate/review histories | Keep collapsed below current work | Past data remains available [US-07, US-09, US-14] |

## Screen specifications

**Activities**: title, actionable reminder count, search by `activityNumber`/`activityName`, role/status filters, rows with `projectName`, `status`, `progress.totalTranslatedVolume` labelled “Logged by you”, and the next valid action. Source: `types/activity.ts`, `TranslatorActivitiesPage.tsx`. Primary action opens an activity. Loading, empty, error and filtered-empty states remain. At 390px show number/name and next action before secondary metadata [US-03–US-05, US-08].

**Activity work**: header `activityNumber`, `activityName`, `projectName`, `status`, role; then `progress.totalTranslatedVolume`, `rework` and weekly estimate without implying total-project percentage. The backend `permissions` determine action visibility. Show the daily form (date, translated pages, optional hours/minutes), one current lifecycle panel (estimate/weekly upload/final/correction), then histories. Use the existing API and `types/activity.ts`; correction uses latest review feedback/marks/page numbers from `types/review.ts`. At 390px stack inputs and keep Save/Submit in view; at 1440px keep current action and essential context together [US-04, US-06–US-14, S4-A, S4-B].

**Edit request dialog**: record date/value, reason, submit, cancel and result; approved edit is one-time and must not be represented as an ordinary instant edit. Source: `TranslatorActivityDetailPage.tsx`, `types/edit-request.ts` [US-07, S4-C].

## Target paths and data gaps

Home → activity → save daily record = 2 actions [US-06]. Bell → reminder destination with estimate form expanded → save = 3 [US-09–US-10]. Home → activity → select file → submit weekly = 3 [US-12, S4-A]. Bell → correction detail = 2 [US-13]. Existing activity/notification APIs appear sufficient for these layout changes; no additive field is required. A true activity-wide completion percentage remains unavailable because there is no authoritative total scope [US-06, US-09].
