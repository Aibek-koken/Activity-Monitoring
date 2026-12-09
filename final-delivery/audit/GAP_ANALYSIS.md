# EasyLang Gap Analysis

Date: 2026-12-08. Baseline: `09a8c7f`. Priorities follow the delivery brief:
P0 blocks mandatory functionality, security or data integrity; P1 is an incomplete mandatory story;
P2 is a non-critical UI/quality issue; P3 is optional after submission.

## P0

No open P0 code defect was confirmed in the audited build. Authentication, CSRF, role isolation, private
document storage and the cross-role review flow were exercised. Two P0 **submission** blockers remain
outside code: no public working URL and no public mock-up repository (see `REMAINING_BLOCKERS.md`).

## P1

| ID | Story | Problem | Fix | Status |
| --- | --- | --- | --- | --- |
| P1-01 | US-34 | Structured volume unit existed only in the schema/entity; manager create/edit always used PAGES. | Added `volumeUnit` to manager create/edit DTOs, service, API types and both activity forms; added backend and frontend regression tests. | FIXED and verified (backend + frontend tests pass) |
| P1-02 | US-26 | Availability is derived from open assignments and planned dates, not a time-off calendar. | Product clarifies it as planning availability; UI text and documentation disclose the limitation. | ACCEPTED LIMITATION |
| P1-03 | US-14/S4-B | Rework and correction pages are page-based even for non-page volume units. | No safe conversion rule exists; documented as a release limitation and excluded from non-page end-to-end claims. | ACCEPTED LIMITATION |
| P1-04 | Testing | One isolated Playwright weekly-version flow remains red/flaky at a UI timing/state assertion. | Split the flow into smaller independent tests and add state waits; integration/acceptance tests cover the same rules. | OPEN TEST ISSUE |

## P2

| ID | Area | Problem | Action |
| --- | --- | --- | --- |
| P2-01 | Chief Editor history | Closed reviews are readable by direct URL but there is no browsable closed-history screen. | Optional post-submission improvement. |
| P2-02 | Notifications | In-app only; no email delivery. | Not required by the final stories. |
| P2-03 | Manager progress | History is capped at 52 weekly points. | Adequate for the course project; document the cap. |
| P2-04 | Demo data | Local demo portfolio seeds many projects/records. | Use the isolated E2E database for state-changing tests. |

## P3

- Object storage adapter and retention/orphan reconciliation for review files.
- Editor-scoped database uniqueness guard and concurrency test for the one-responsible-project rule.
- Export of reports and a closed-review archive.

## Documentation / evidence gaps

- Human usability results: PENDING HUMAN TESTING (protocols and templates are ready).
- Public deployment: BLOCKED (owner must provide hosting/credentials).
- Public mock-up repository: BLOCKED (owner must approve publication).
- Video: prepared materials only; the team records the final video.
