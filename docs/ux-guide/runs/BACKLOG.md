# UX refactor open items

| Stage | Item | Reason |
| --- | --- | --- |
| EL-UX-04 | DOCX review browser evidence | The Chief Editor flow preserves download-only DOCX treatment and existing unit coverage, but the isolated screenshot flow uploaded PDF to exercise marking. |
| EL-UX-04 follow-up | Translator detail-to-back scroll restoration assertion | Number search and URL filter behavior were exercised, but the isolated browser path did not assert restoration of list scroll position after returning from detail. |
| EL-UX-03 follow-up | Weekly estimated-total history | The manager progress response exposes only the latest estimate snapshot. A real dated series is needed before drawing history or trends. |
| EL-UX-03 follow-up | Future-period translator availability | Current availability is an open-assignment count within the manager's projects. Schedules and time off are absent; future calendar availability requires separate data. |
| EL-UX-04 follow-up | Mobile shell vertical space | At 390px the role navigation and progress filters push detailed metrics below the first viewport. The content is reachable and has no horizontal overflow; a shorter navigation treatment would need a separate accessibility review. |

## Closed in EL-UX-04

- The stage 03 risk-first home and staffing comparison are present and were included in the paired comparison.
- The after-image pair index compares translator, Chief Editor and manager routes with stage 00 baselines.
- A live final-cycle return → translator correction → editor approval → manager progress browser loop replaces the fixture-only correction evidence gap.
- Nullable volume call sites were audited. Nullable metrics visible on manager monitoring/progress and translator summaries already guard unknown values before calling the legacy numeric formatter. Remaining formatter calls are for required or explicitly checked fields; no invented zero was observed in the exercised role paths.
