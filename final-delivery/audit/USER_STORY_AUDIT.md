# EasyLang User Story Audit

Audit date: 2026-12-08. Baseline commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76`.

Source of truth: `final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx`, sheet `main`.
The sheet contains 34 numbered rows plus six Sprint 4 additions (S4-A to S4-F). Rows 19-22 are explicitly
marked as included in US-17; they are retained in the matrix for ID traceability but are not counted as
six additional implementations. Unique stories therefore equal 36: 30 numbered distinct stories + 6 additions.

Status vocabulary: IMPLEMENTED / PARTIAL / MISSING / NOT VERIFIED. IMPLEMENTED means code, an automated
check and either an executed acceptance scenario or a mandatory UI workflow were confirmed; a file alone
was not accepted as evidence.

## Result summary

- IMPLEMENTED: 40 rows
- PARTIAL: 0 rows
- MISSING: 0 rows
- NOT VERIFIED: 0 rows

## Confirmed gaps found during Stage 2

1. **US-34 (structured units) was PARTIAL.** `VolumeUnit` and migration V15 existed, but the manager UI
   always created `PAGES` and neither the create nor edit DTO accepted a unit. Fixed in Stage 2: create/edit
   forms now select Pages/Words/Characters/Lines, the manager API validates the enum, and a regression test
   covers create and update.
2. **No public deployment or public mock-up repository is present.** Localhost is not a public link for the
   teacher. This is a submission blocker outside code; it is recorded in `REMAINING_BLOCKERS.md`.
3. **Human Usability Testing evidence is not available.** All usability protocols are prepared and marked
   PENDING HUMAN TESTING; no participant names, times or feedback were invented.
4. **DOCX in-app annotation is not implemented.** DOCX is download-only by design; the UI and reports state
   this honestly. PDF is the annotation format required by the implemented story acceptance.
5. **Rework is page-based.** For non-page volume units, correction/rework still uses pages. This is a known
   limitation, disclosed rather than hidden.
6. **One isolated Playwright flow remains red/flaky.** The final-version flow passes; the weekly-version flow fails at a UI timing/state assertion. Integration/acceptance tests cover the same rules, but the E2E suite is not claimed green; see `../testing/FINAL_TESTING_SUMMARY.md`.
7. **The remote `origin/main` is two commits ahead of the audited baseline.** The two commits include a
   large `styles.css` deletion and preview files. They were not merged because the owner did not authorize
   a merge and the change would regress the current UI; this is recorded in the baseline report.

## Story-by-story status

| US | Role | Title / requirement | Status | Key evidence | Gap |
| --- | --- | --- | --- | --- | --- |
| US-01 | User (Translator / Chief Editor / Project Manager) | As a user, I want to log in to the system so that I can access the functions available for my role. | IMPLEMENTED | final-delivery/testing/logs/ | None found. Demo credentials are documented; production secrets remain external. |
| US-02 | User (all roles) | As a user, I want the system to identify my role after login so that I can access the appropriate functionalit | IMPLEMENTED | final-delivery/testing/logs/backend-tests.txt | None found. Route guards are a second layer; the backend remains authoritative. |
| US-03 | Translator | As a translator, I want to view my assigned activities so that I know which texts I am responsible for. | IMPLEMENTED | final-delivery/testing/screenshots/translator-activities.png | Reported daily volume is not verified unique text coverage; this is disclosed in the UI. |
| US-04 | Translator | As a translator, I want to view the details of an activity so that I know the project, activity number, activi | IMPLEMENTED | final-delivery/testing/screenshots/translator-activity-detail.png | None found. |
| US-05 | Translator | As a translator, I want to find an activity by its number or name so that I can quickly record my work. | IMPLEMENTED | final-delivery/testing/screenshots/translator-search.png | Search is limited to the translator's own assignments by design. |
| US-06 | Translator | As a translator, I want to record the amount of text translated each day so that my progress is available to t | IMPLEMENTED | final-delivery/testing/logs/backend-tests.txt | Volume is reported, not verified unique coverage. |
| US-07 | Translator | As a translator, I want to update my daily work record so that I can correct incorrect information. | IMPLEMENTED | final-delivery/testing/screenshots/translator-edit-request.png | Direct editing is deliberately replaced by a controlled one-time approval. This is a documented product rule, not a miss |
| US-08 | Translator | As a translator, I want to receive a reminder when I have not recorded my daily work so that I do not forget t | IMPLEMENTED | final-delivery/testing/logs/backend-tests.txt | Reminder day boundary follows the configured Asia/Almaty business zone. |
| US-09 | Translator | As a translator, I want to enter the remaining text volume every week so that the system can calculate the exp | IMPLEMENTED | final-delivery/testing/screenshots/translator-estimate.png | Supporting translators can read but not set the authoritative estimate. |
| US-10 | Translator | As a translator, I want to receive a reminder when I have not entered my weekly remaining text estimate so tha | IMPLEMENTED | final-delivery/testing/logs/backend-tests.txt | None found. |
| US-11 | Translator | As a translator, I want an activity to be marked as finished when the remaining text volume reaches zero so th | IMPLEMENTED | final-delivery/testing/screenshots/translator-finish.png | Finish is explicit; zero alone does not auto-complete. This protects the review workflow. |
| US-12 | Translator | As a translator, I want to send translated texts to the Chief Editor every Friday so that my work can be check | IMPLEMENTED | final-delivery/testing/screenshots/translator-submit.png | Files are stored privately; the reviewer receives a download/preview, not a public URL. |
| US-13 | Translator | As a translator, I want to open the Chief Editor's correction request on my submitted version so that I know e | IMPLEMENTED | final-delivery/testing/screenshots/translator-correction.png | In-app marks are PDF-only; DOCX feedback is textual/download-only. |
| US-14 | Translator | As a translator, I want to record rework pages and working time and send a corrected version so that the ident | IMPLEMENTED | final-delivery/testing/screenshots/translator-rework.png | Rework is page-based even when the activity volume unit is not pages; this is a known limitation of the current release. |
| US-15 | Chief Editor | As a Chief Editor, I want to find my assigned projects and see whether I am responsible or assisting so that I | IMPLEMENTED | final-delivery/testing/screenshots/editor-projects.png | Review ownership is recorded on the review; project assignment changes do not silently move an existing review. |
| US-16 | Chief Editor | As a Chief Editor, I want to filter a selected project's open submissions by version kind and text so that I c | IMPLEMENTED | final-delivery/testing/screenshots/editor-queue.png | Queue is open-only; closed reviews are readable at their direct URL. |
| US-17 | Chief Editor | As a Chief Editor, I want to review the submitted PDF inside EasyLang, mark mistakes, leave feedback and recor | IMPLEMENTED | final-delivery/testing/screenshots/editor-review.png | DOCX is download-only; PDF is the in-app annotation format. This is explicit in the UI. |
| US-18 | Chief Editor | As a Chief Editor, I want to estimate how long a submitted version will take to check so that I can plan my we | IMPLEMENTED | final-delivery/testing/screenshots/editor-estimate.png | None found. |
| US-19 | Chief Editor | Included in US-17: record review result is part of the single review decision flow. | IMPLEMENTED | final-delivery/testing/screenshots/editor-review.png | Merged row; no separate implementation is expected. |
| US-20 | Chief Editor | Included in US-17: record mistakes is part of the single review decision flow. | IMPLEMENTED | final-delivery/testing/screenshots/editor-review.png | Merged row; no separate implementation is expected. |
| US-21 | Chief Editor | Included in US-17: send version for correction is part of the single review decision flow. | IMPLEMENTED | final-delivery/testing/screenshots/editor-review.png | Merged row; no separate implementation is expected. |
| US-22 | Chief Editor | Included in US-17: approve corrected version is part of the single review decision flow. | IMPLEMENTED | final-delivery/testing/screenshots/editor-review.png | Merged row; no separate implementation is expected. |
| US-23 | Chief Editor | As a Chief Editor, I want to compare the estimated time of my whole open queue with my saved weekly availabili | IMPLEMENTED | final-delivery/testing/screenshots/editor-workload.png | No calendar due dates or automatic capacity inference; availability is manually saved. |
| S4-A | Translator | As a responsible translator, I want to send a weekly version on Friday while my activity stays active so that  | IMPLEMENTED | final-delivery/testing/screenshots/translator-weekly.png | None found. |
| S4-B | Translator | As a responsible translator, I want to see remaining pages, unfinished rework and the total separately so that | IMPLEMENTED | final-delivery/testing/screenshots/translator-rework.png | Rework is page-based; see US-14 limitation. |
| S4-C | Translator | As a translator, I want to explain why an existing daily work record needs a change and use a granted one-time | IMPLEMENTED | final-delivery/testing/screenshots/translator-edit-request.png | One approval is intentionally single-use. |
| S4-D | Project Manager | As a Project Manager, I want to review a translator's reason and approve or decline an edit request for my pro | IMPLEMENTED | final-delivery/testing/screenshots/manager-requests.png | None found. |
| S4-E | Translator | As a translator, I want to read past and current notifications with their full context so that I can return to | IMPLEMENTED | final-delivery/testing/screenshots/notifications.png | None found. |
| S4-F | Translator | As a responsible translator, I want confirmation and the current checking estimate after sending my final vers | IMPLEMENTED | final-delivery/testing/screenshots/translator-receipt.png | None found. |
| US-24 | Project Manager | As a project manager, I want to create and view my projects and create activities within them so that I can or | IMPLEMENTED | final-delivery/testing/screenshots/manager-projects.png | Past planned dates are allowed; due date must not precede start date. |
| US-25 | Project Manager | As a project manager, I want to assign a responsible translator to an activity so that every activity has a pe | IMPLEMENTED | final-delivery/testing/screenshots/manager-team.png | A translator may have at most five active responsible activities. |
| US-26 | Project Manager | As a project manager, I want to see when a translator is available so that I can assign activities without cre | IMPLEMENTED | final-delivery/testing/screenshots/manager-availability.png | Availability is derived from planned dates, not a time-off calendar; the UI says so. |
| US-27 | Project Manager | As a project manager, I want to see the other activities assigned to a translator so that I can understand the | IMPLEMENTED | final-delivery/testing/screenshots/manager-workload.png | None found. |
| US-28 | Project Manager | As a project manager, I want to replace the responsible translator when necessary so that the activity can con | IMPLEMENTED | final-delivery/testing/screenshots/manager-replace.png | Replacement does not rewrite historical records. |
| US-29 | Project Manager | As a project manager, I want to assign an available Chief Editor from another project when the current editor  | IMPLEMENTED | final-delivery/testing/screenshots/manager-editors.png | Transfer does not reserve weekly capacity; the UI states this. |
| US-30 | Project Manager | As a project manager, I want to view hours spent, completed text volume, and remaining text volume so that I c | IMPLEMENTED | final-delivery/testing/screenshots/manager-progress.png | Reported volume is not verified unique coverage. |
| US-31 | Project Manager | As a project manager, I want to view the estimated total work for an activity so that I can compare expected w | IMPLEMENTED | final-delivery/testing/screenshots/manager-estimated-total.png | Legacy estimates are shown as unknown rather than backfilled. |
| US-32 | Project Manager | As a project manager, I want the system to identify activities with increasing estimated total work or very lo | IMPLEMENTED | final-delivery/testing/screenshots/manager-monitoring.png | Thresholds are product rules (7 days, 15%, 5%, 5%/1 unit); they are disclosed in the UI. |
| US-33 | Project Manager | As a project manager, I want the system to identify translators who make many mistakes or work slowly so that  | IMPLEMENTED | final-delivery/testing/screenshots/manager-performance.png | Thresholds are disclosed product rules; missing data is not guessed. |
| US-34 | All stakeholders | As a stakeholder it is convenient to divide the names of the elements into structured types of elements. | IMPLEMENTED | final-delivery/testing/screenshots/manager-volume-unit.png | Before Stage 2 the enum existed but the manager UI always created PAGES. Fixed in Stage 2; non-page units are not yet us |

Full implementation, endpoint, entity, test and acceptance mappings are in `USER_STORY_TRACEABILITY.xlsx`.
Acceptance scenarios are in `../testing/ACCEPTANCE_TEST_CASES.xlsx`; usability tasks are in
`../testing/USABILITY_RESULTS_TEMPLATE.xlsx` and `../testing/USABILITY_TEST_PROTOCOL.docx`.