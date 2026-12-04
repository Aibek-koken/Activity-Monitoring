# UX refactor open items

| Stage | Item | Reason |
| --- | --- | --- |
| EL-UX-02 | Chief Editor queue, review workbench, mobile decision placement | Foundation styles the shell; review interaction needs its own state-based pass. |
| EL-UX-03 | Manager risk-first home and staffing comparison | These are story-specific information architecture changes. |
| EL-UX-04 | Complete after-pair screenshots and visual comparison | Required final integration evidence. |
| EL-UX-04 | Reconcile older nullable numeric formatters outside shared quantity pattern | Some legacy displays still call `formatVolume` with a zero fallback. Audit call sites against API completeness before changing their meaning. |
| EL-UX-01 follow-up | Live correction browser scenario | The correction layout and overflow are checked with a read-only response fixture; an end-to-end editor decision followed by translator correction has not been run in this stage. |
| EL-UX-04 | Compare translator after images with stage 00 before pairs | Final integration stage owns paired visual comparison. |
