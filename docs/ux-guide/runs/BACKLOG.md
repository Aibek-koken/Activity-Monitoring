# UX refactor open items

| Stage | Item | Reason |
| --- | --- | --- |
| EL-UX-01 | Translator task hierarchy and lifecycle panels | Role-specific detail work belongs to the next stage; foundation preserves workflows. |
| EL-UX-02 | Chief Editor queue, review workbench, mobile decision placement | Foundation styles the shell; review interaction needs its own state-based pass. |
| EL-UX-03 | Manager risk-first home and staffing comparison | These are story-specific information architecture changes. |
| EL-UX-04 | Complete after-pair screenshots and visual comparison | Required final integration evidence. |
| EL-UX-04 | Reconcile older nullable numeric formatters outside shared quantity pattern | Some legacy displays still call `formatVolume` with a zero fallback. Audit call sites against API completeness before changing their meaning. |
