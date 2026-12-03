# Sprint 6 — Project Manager workflows

Last updated: 2026-12-03

## Integrated stories

| Story | Current implementation |
| --- | --- |
| US-31 — Assign Additional Chief Editor | Project Managers can add supporting editors while retaining the responsible editor, see editor workload/capacity, and transfer an open review to an assigned supporting editor. Review ownership changes are recorded in V13 audit history. |
| US-32 — View Activity Progress | The manager can inspect records and estimates for owned activities, including unassigned activities, with unknown hours/estimates kept distinct from zero. Previous translators' activity records remain included. |
| US-33 — View Estimated Total Work | Each new weekly estimate stores the completed translated volume known when it was saved. The manager sees that snapshot plus remaining volume. Older estimates without snapshots report unavailable. |
| US-34 — Detect Problematic Activities | Monitoring flags open assigned activities for rising total estimates, no daily work after seven days, or very low progress after fourteen days. The response provides thresholds and reason text. |
| US-35 — Monitor Translator Performance | Monitoring flags frequent correction requests / high redo volume and pace below the unit-specific team median. Missing evidence is shown as insufficient data. Review outcomes are attributed to the activity's current responsible translator. |
| US-36 — units | The workbook story is brief and ambiguous. Following the branch handoff interpretation, activities have `PAGES`, `WORDS`, `CHARACTERS`, or `LINES` metadata. Manager progress and monitoring label and compare volumes by unit. V15 defaults existing activities to `PAGES`. |

## Integration and data notes

- Local Sprint 5 project/activity creation, editing, and team staffing remain in `main` alongside remote US-29/US-30 screens and APIs.
- The incoming branch labels US-31/US-32 as US-29/US-30; the current workbook is authoritative and uses US-31 for additional Chief Editor assignment and US-32/US-33 for activity progress/estimated total work.
- V13 already creates review transfer history. V14 adds `weekly_estimates.completed_volume_snapshot`; V15 adds `activities.volume_unit` with `PAGES` as the default. Applied migrations are not edited.
- The uploaded snapshot branch used a different V14 checksum/name and also created a separate `review_reassignment_history` table. The integrated implementation instead uses V13 `review_transfers`. A database that already applied the snapshot's V14 needs a reviewed Flyway history/schema reconciliation before running this version; do not edit the shared migration to hide the mismatch.
- Unit values are currently metadata for manager progress and monitoring. Translator work-entry and PDF correction flows remain page-based, so non-page units are not yet fully end-to-end supported and should not be offered for new work until those flows are generalized.
- Risk thresholds are service constants returned by the monitoring API. They are not configurable by project.
- Reported translated volume can include overlapping work by multiple translators because the domain has no exclusive source-text ranges. It is not a verified unique-text completion figure.
- Performance rates need a minimum of eight timed work hours; correction rates need at least two decided reviews; pace needs at least two eligible teammates for a median. Insufficient samples do not create flags.

## Verification

The 2026-12-03 integration session did not run automated tests or builds. The remote branch handoff contains prior branch-specific verification, but the combined local history and migrations still need full regression and PostgreSQL migration verification.
