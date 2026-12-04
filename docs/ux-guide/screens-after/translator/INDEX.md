# EL-UX-01 translator after evidence

All images are loaded browser captures from the isolated Playwright stack. Sizes are 1440×900, 1024×768 and 390×844. The correction state is a read-only API response fixture over the isolated demo activity; it does not claim a live correction request existed in that database.

| Route | State | Stories | Images |
| --- | --- | --- | --- |
| `/translator` | Assigned list with number/name search, role and status filters, personal logged volume and next action | US-03–US-05, US-08 | [1440](list-1440.png) / [1024](list-1024.png) / [390](list-390.png) |
| `/translator/activities/:id` | Active responsible work: identity, distinct remaining/rework/total, weekly version, estimate and daily entry | US-04, US-06, US-09–US-12, S4-A, S4-B | [1440](detail-1440.png) / [1024](detail-1024.png) / [390](detail-390.png) |
| `/translator/activities/:id#weekly-estimate` | Reminder destination with the estimate form expanded | US-09, US-10 | [390](estimate-390.png) |
| `/translator/activities/:id#correction` | Loaded correction fixture with feedback, page numbers, rework entry and corrected upload | US-13, US-14, S4-B | [1440](correction-1440.png) / [1024](correction-1024.png) / [390](correction-390.png) |

Previous-role and other-state after captures remain assigned to EL-UX-02 through EL-UX-04. The stage 00 baseline remains in `../../screens-before/INDEX.md`.
