# EL-UX-04 cross-role integration handoff

## Status

Implemented on `ux-refactor-night` with live disposable-data review and edit-request loops, loaded three-width captures, paired comparison and stage report. No commit, push or runner invocation was made. The runner owns its validation and commit.

## Stories and screens changed

- US-01/02: real sign-in, role redirect, sign-out and shared navigation were checked. Manager home gained a direct Activity Progress action after the integration path exposed that missing destination.
- US-07 and S4-C/D: real old-record request, manager approval and one-time translator edit were checked. Manager request states now read “Pending decision”, “Approved for one edit”, “Declined” or “Edit used”.
- US-12–US-14, US-17, merged US-19/21/22, S4-A/B/F: a final PDF went through return, correction and approval with feedback, documents, immutable decisions and translator completion. The separate weekly path covers marks, rework and final completion. Notification receipt time now uses Almaty.
- US-32/34/35: approved activity progress, risk evidence and role links were checked; no invented completion or trend was added.

## Files

Product: `frontend/src/components/TranslatorNotificationCenter.tsx`, `frontend/src/pages/ProjectManagerMonitoringPage.tsx`, `frontend/src/pages/ProjectManagerRequestsPage.tsx`.

Checks: `frontend/e2e/sprint4.spec.ts`, `frontend/e2e/ux-cross-role-edit.spec.ts`, `frontend/src/pages/ProjectManagerRequestsPage.test.tsx`, `frontend/scripts/run-ux-e2e.sh`.

Evidence: `docs/ux-guide/screens-after/` role images and indexes, `docs/ux-guide/11-traceability-matrix.md`, `docs/ux-guide/runs/MORNING_REPORT.md`, `BACKLOG.md`, `DECISIONS.md`, `docs/STATE.md`.

## Actual commands and outcomes

| Command | Outcome |
| --- | --- |
| `cd backend && mvn test -q` | PASS: 117 tests, 0 failures/errors, 6 skipped. |
| `cd frontend && npm test -- --reporter=dot` | PASS: 107/107. The first concurrent run had a 1-second loading timeout in the manager progress deep-link test; its targeted rerun and the full rerun passed. An earlier request-status assertion was updated with the new vocabulary. |
| `cd frontend && npm run lint` | PASS. |
| `cd frontend && npm run build` | PASS. |
| `cd frontend && UX_CAPTURE_INTEGRATION=1 bash ./scripts/run-ux-e2e.sh e2e/sprint4.spec.ts --project=desktop` | PASS: 2/2 after adding the missing manager progress link. Earlier attempts exposed that link and a capture viewport transition; both were repaired. |
| `cd frontend && UX_CAPTURE_INTEGRATION=1 bash ./scripts/run-ux-e2e.sh e2e/sprint4.spec.ts --project=desktop` (final recapture) | PASS: 2/2 with a valid one-page PDF fixture and a rendered-page wait; returned and approved images show the loaded document. |
| `cd frontend && UX_CAPTURE_INTEGRATION=1 bash ./scripts/run-ux-e2e.sh e2e/ux-cross-role-edit.spec.ts --project=desktop` | PASS: 1/1. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/*.spec.ts` | PASS: 37 passed, 23 intentional skips across nine spec files, each with a fresh disposable database. Skips are frozen baseline capture and tablet/mobile repeats of state-changing desktop flows; their 1440/1024/390 captures run inside desktop tests. |
| `bash -n frontend/scripts/run-ux-e2e.sh` and `git diff --check` | PASS. |

The first full-suite invocation found an empty Bash options array on macOS; the launcher now handles it. A later exploratory matrix run found Sprint 4 write-through specs replaying on tablet/mobile against desktop-mutated rows. Those specs now run once on desktop while their 1440/1024/390 captures still run inside the desktop test. A subsequent full invocation exposed another launcher race: Actuator health answered before the transactional demo seed committed, so the first Sprint 3 sign-in failed. The launcher now waits for the seeded translator and activity in PostgreSQL. The final isolated matrix result belongs in the row above.

## Screenshots and measured budgets

The [after index](../screens-after/INDEX.md) pairs all ten stage 00 states and links the live correction, return, approval, manager progress and populated edit request at 1440×900, 1024×768 and 390×844. Each new live capture asserts no document-level horizontal overflow. The final editor captures wait for an actual rendered PDF page rather than a loading skeleton. The [morning report](MORNING_REPORT.md) has comparison notes and the complete budget table. All measured paths meet the specified limits; the live correction reminder itself was not regenerated for the two-action bell count.

## Decisions, backlog and next-stage notes

`DECISIONS.md` records the integration choices; `BACKLOG.md` retains DOCX browser evidence, dated estimated-total history, future calendar availability and mobile shell vertical space as open items. The current workbook numbers are reconciled in `11-traceability-matrix.md`. This is stage 04 of the requested five stages; no next stage was started.
