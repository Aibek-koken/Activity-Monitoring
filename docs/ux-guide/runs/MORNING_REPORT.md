# EL-UX-04 morning report

## Achieved scope

The three redesigned workspaces were exercised as one product on disposable PostgreSQL data. A responsible translator finished and sent a final PDF; the Chief Editor saved checking time and returned it with feedback and one page to redo; the translator saw that feedback and uploaded a corrected PDF; the Chief Editor approved cycle 2; the translator saw completion and both preserved files; the Project Manager opened Activity Progress for the completed activity. The separate daily-record path covered a translator's reason, the manager's one-time approval, and exactly one approved edit. The existing weekly version path also passed with marks, rework and final completion.

Observed UI fixes: notification receipt time now uses Asia/Almaty; edit-request states use plain language; the manager home now links directly to Activity Progress. The browser test also discovered and repaired its own empty-options Bash array handling and a mobile-to-desktop navigation transition. No backend, schema, auth, CSRF, ownership, business mutation or dependency changed.

## Before and after comparison

The [paired image index](../screens-after/INDEX.md) links all ten frozen stage 00 states to their after views. The [before index](../screens-before/INDEX.md) and the [Translator](../screens-after/translator/INDEX.md), [Chief Editor](../screens-after/chief-editor/INDEX.md) and [Project Manager](../screens-after/project-manager/INDEX.md) indexes give routes, states and story IDs. All listed live handoff images contain loaded data and were captured at 1440×900, 1024×768 and 390×844. Browser assertions found document overflow ≤1px in each new capture.

The most visible shift is in task order. The translator detail leads with current state, separate remaining and rework measures, and the active action before histories. The editor home exposes the next open version before availability, and its review desk joins the PDF, marks and immutable decision. The manager root now leads with flagged activity evidence; staffing and progress are dedicated, direct routes. Mobile navigation remains usable, although the top shell occupies substantial vertical space and the progress metrics require scrolling below its filter panel. The extra live captures show actual correction, approval and edit-request states rather than fixture-only or empty states.

## Cross-role consistency check

| Item | Observed result and evidence |
| --- | --- |
| Status and version vocabulary | Final cycle 1 becomes “Corrections requested” for the translator and a returned, read-only review for the editor; cycle 2 becomes “Approved” and “Completed” in editor, translator and manager views. Weekly and final stay distinct in the Sprint 4 browser paths. |
| Activity and person identity | `EL-2026-002` and “Supplier contract appendix” survive the live handoff. The manager risk and staffing captures show responsible people by name; the team cards keep role labels. No fabricated project-number prefix was added. |
| Almaty dates | Existing review, estimate and manager progress formatters render instants in Asia/Almaty. The stage 04 notification dialog was corrected to use that formatter; date-only daily records remain date-only. |
| Units and completeness | Manager progress shows reported volume, latest remaining estimate, worked hours and rework separately; screenshots and unit tests distinguish unknown from measured zero. Editor workload keeps unscored reviews separate from known checking hours. |
| Feedback and decisions | Live return feedback and one page to redo appear on the translator correction panel. Both editor decisions close their cycle read-only; original and corrected PDF bytes were retrieved separately in the browser path. |
| Back and filter context | Translator number search persists in the URL and editor kind filtering narrows the selected project queue. Editor decisions return to that project (`?project=`); manager risk links select the target activity in progress. A dedicated translator detail-to-back scroll restoration assertion was not run. |

The live path tested a rendered one-page PDF in both review cycles; DOCX download-only behavior was preserved but lacks a dedicated browser check.

## Interaction budgets

Actions count clicks, taps, file selection and submits; typing, scrolling and network waits are excluded. Confirmation clicks for irreversible decisions are counted.

| Path | Measured | Target | Evidence |
| --- | ---: | ---: | --- |
| List → daily record saved | 2 | ≤3 | `ux-translator.spec.ts` |
| List → old-record edit request sent | 4 | ≤4 | `ux-cross-role-edit.spec.ts` |
| List → approved edit saved | 4 | ≤4 | `ux-cross-role-edit.spec.ts` |
| Reminder → weekly estimate saved | 3 | ≤3 | `ux-translator.spec.ts` |
| List → weekly version sent | 3 | ≤3 | `ux-translator.spec.ts` |
| Bell → correction context | 2 | ≤2 | Stage 01 route assertion; live correction content in `sprint4.spec.ts` |
| Editor home → next version | 1 | ≤2 | `ux-chief-editor.spec.ts` |
| Decision after saved marks | 2 | ≤2 | `ux-chief-editor.spec.ts` |
| Manager home → risk signal | 0 | ≤1 | `ux-project-manager.spec.ts` |
| Manager home → staffing comparison | 2 | ≤2 | `ux-project-manager.spec.ts` |
| Manager home → replacement saved | 3 | ≤4 | `ux-project-manager.spec.ts` |

There are no measured budget misses. The bell-to-correction action count remains based on the stage 01 route test; stage 04 confirms the destination against a live returned review but does not generate a new correction reminder during that count.

## Checks against baseline

Stage 00 baseline had frontend unit 96/97 and desktop auth 5/7 due stale expectations; lint, build and backend 117 tests (6 PostgreSQL skips) passed. Stage 04 finished with frontend unit 107/107, lint and build passing, backend 117 tests with six skips, and the full isolated Playwright matrix passing 37 tests with 23 intentional skips. The redesigned stage 04 commands are recorded in [the handoff](handoff-EL-UX-04.md). The full Playwright matrix was not a stage 00 baseline pass, so comparison is to the documented partial baseline and the stage 01–03 gates, not an invented all-project baseline.

## Decisions and open items

- No interaction budget missed its measured target. A new live bell-to-correction reminder count and translator detail-to-back scroll restoration were not verified; the existing route count and URL behavior are the evidence available.
- The current workbook's `main` sheet lists US-01–US-24, US-27–US-36 and S4-A–S4-F. US-25/26 are incorporated in US-24 rather than separate rows. The [traceability matrix](../11-traceability-matrix.md) maps every numbered ID and records stage 04 verification.
- Keep DOCX download-only. The live cross-role cycle used PDF; a dedicated DOCX browser path remains unverified.
- Keep separate personal volume, remaining estimate, rework and unscored review load. The manager progress view has the latest estimate snapshot, so no historical trend is drawn. Future calendar availability remains unknown.
- A real final correction review is now captured. This closes the stage 01 fixture-only evidence gap for that state.
