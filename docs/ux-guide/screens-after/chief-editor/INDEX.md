# Chief Editor after images — EL-UX-02

All PNGs are loaded 1440×900, 1024×768 or 390×844 viewport captures from the isolated `ux-chief-editor.spec.ts` browser flow. A translator uploaded a valid one-page PDF, then the Chief Editor opened and decided that version. The page uses a viewport capture so the sticky workbench header is not repeated by Chromium's full-page stitching; the 390px marks and decision captures show lower sections explicitly.

| Route | State | Stories | 1440×900 | 1024×768 | 390×844 |
| --- | --- | --- | --- | --- | --- |
| `/chief-editor` | Cross-project next open version, unknown estimate, availability form | US-15, US-16, US-23 | [PNG](queue-1440.png) | [PNG](queue-1024.png) | [PNG](queue-390.png) |
| `/chief-editor?project=<assigned>` | Owned project queue and version filter | US-15, US-16 | [PNG](project-queue-1440.png) | [PNG](project-queue-1024.png) | [PNG](project-queue-390.png) |
| `/chief-editor/reviews/<open>` | Loaded PDF, marks panel, time and decision | US-17–US-22 | [PNG](review-open-1440.png) | [PNG](review-open-1024.png) | [PNG](review-open-390.png) |
| `/chief-editor/reviews/<open>` | Saved box mark linked to page and list | US-17, US-20 | [PNG](review-marked-1440.png) | [PNG](review-marked-1024.png) | [PNG](review-marked-390.png) |
| `/chief-editor/reviews/<closed>` | Approved result, read-only controls | US-17, US-19 | [PNG](review-closed-1440.png) | [PNG](review-closed-1024.png) | [PNG](review-closed-390.png) |
| `/chief-editor/reviews/<open>` | Marks list and time on mobile | US-17, US-18, US-20 | — | — | [PNG](review-marks-390.png) |
| `/chief-editor/reviews/<open>` | Mobile decision controls | US-17, US-19, US-21 | — | — | [PNG](review-decision-390.png) |
| `/chief-editor/reviews/<open>` | Return confirmation with feedback/pages | US-17, US-21, US-22 | — | — | [PNG](review-return-confirm-390.png) |

## EL-UX-04 live handoff

| Route | Loaded state | Stories | 1440×900 | 1024×768 | 390×844 |
| --- | --- | --- | --- | --- | --- |
| `/chief-editor/reviews/:id` | First final cycle returned, feedback and correction pages retained, decision controls absent | US-17, US-19, US-21 | [PNG](returned-live-1440.png) | [PNG](returned-live-1024.png) | [PNG](returned-live-390.png) |
| `/chief-editor/reviews/:id` | Corrected final cycle approved, read-only result and original download | US-17, US-19, US-22 | [PNG](approved-live-1440.png) | [PNG](approved-live-1024.png) | [PNG](approved-live-390.png) |
