# Story traceability

The source is the latest local workbook's `main` and `Source Notes` sheets. “Included” means the current workbook has no separate row for that ID. Shared rules refer to `04-ux-rules.md` and `05-design-system.md`.

| Story | Screen/component/rule | Implementation sprint |
| --- | --- | --- |
| US-01 | Login form, validation, generic failure; `LoginPage.tsx` | 0, 4 |
| US-02 | Protected routing, shared shell and role navigation; `App.tsx`, `WorkspaceLayout.tsx` | 0, 4 |
| US-03 | Translator assigned list/rows | 1 |
| US-04 | Translator activity identity, status and detail | 1 |
| US-05 | Number/name search and URL filters | 1 |
| US-06 | Daily entry and own volume | 1 |
| US-07 | Daily history, edit request and one-time edit | 1, 4 |
| US-08 | Daily reminder bell/destination | 1 |
| US-09 | Weekly estimate entry and history | 1 |
| US-10 | Weekly reminder destination | 1 |
| US-11 | Zero remaining and Finish action | 1 |
| US-12 | Weekly/final version submission | 1, 4 |
| US-13 | Correction notification and feedback | 1, 4 |
| US-14 | Rework record and corrected upload | 1, 4 |
| US-15 | Editor assigned projects and role | 2 |
| US-16 | Open review queue and filters | 2 |
| US-17 | PDF workbench, marks, single decision | 2, 4 |
| US-18 | Expected checking time | 2 |
| US-19 | Review result; included in US-17 per workbook | 2, 4 |
| US-20 | Mistake marks; included in US-17 per workbook | 2 |
| US-21 | Return for correction; included in US-17 per workbook | 2, 4 |
| US-22 | Approve corrected version; included in US-17 per workbook | 2, 4 |
| US-23 | Whole-queue workload, unknown estimates | 2 |
| US-24 | Manager projects, activities and create/edit | 3 |
| US-25 | Incorporated in US-24; no separate current workbook row (`Source Notes`) | 3 |
| US-26 | Incorporated in US-24; no separate current workbook row (`Source Notes`) | 3 |
| US-27 | Assign responsible translator | 3 |
| US-28 | Assignment-based availability and precise label | 3 |
| US-29 | Other assignments/workload by translator | 3 |
| US-30 | Replace responsible translator | 3 |
| US-31 | Additional Chief Editor and review transfer | 3 |
| US-32 | Reported activity progress, known/unknown data | 3, 4 |
| US-33 | Latest estimated total and history gap | 3 |
| US-34 | Growing/low-progress activity flags | 3, 4 |
| US-35 | Translator performance indicators and evidence | 3, 4 |
| US-36 | Structured volume unit labels and no cross-unit sums | 0, 3 |
| S4-A | Weekly version while work remains active | 1, 4 |
| S4-B | Remaining/rework/total separation | 1, 4 |

Historical workbook rows S4-C–S4-F are preserved through translator edit requests, manager decisions, notification history and final receipt [US-07, US-12–US-14].

## EL-UX-04 verification ledger

The current workbook `main` sheet contains US-01–US-24 and US-27–US-36, plus S4-A–S4-F. It has no separate US-25 or US-26 row; those functions are incorporated in US-24 in `Source Notes`. The table above maps every numbered ID, including the merged US-19–US-22 rows and S4-A/B. The live isolated browser paths verify US-01/02 through sign-in and role routing; US-07 and S4-C/D through a translator request, manager decision and one edit; and US-12–US-14, US-17, US-19, US-21/22 and S4-A/B through weekly and final review loops. The manager progress view verifies US-32 after final approval. Existing role browser checks cover US-34/35 monitoring presentation. US-25/26 remain included, not independently tested story rows. Historical S4-E/F are covered by notification and final receipt assertions.

The live loop does not exercise every variant of PDF marking or DOCX review; the Chief Editor role browser and unit tests cover PDF marks, while DOCX download-only behavior remains an explicit unverified browser state. See `runs/MORNING_REPORT.md` for exact commands, screenshot pairs and remaining limits.
