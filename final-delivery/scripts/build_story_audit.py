#!/usr/bin/env python3
"""Build the EasyLang User Story traceability workbook and audit markdown.

Source of truth for story rows: final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx (main sheet).
"""
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "final-delivery" / "audit"
OUT.mkdir(parents=True, exist_ok=True)

HEADERS = [
    "US ID", "User Role", "Original Requirement", "Acceptance Criteria", "Functional Requirements",
    "Implementation Status", "Frontend Page/Component", "Backend Endpoint", "Backend Service",
    "Database Entities", "Existing Unit Tests", "Existing Integration/E2E Tests", "Acceptance Test",
    "Usability Test", "Evidence", "Documentation Section", "Detected Gaps", "Required Actions",
]

# Story text is taken from the final workbook. 19-22 are explicit merged rows pointing at US-17.
S = []


def add(us, role, original, acceptance, fr, fe, api, svc, db, unit, integ, at, ut, evidence, doc, gap, action, status="IMPLEMENTED"):
    S.append(dict(us=us, role=role, original=original, acceptance=acceptance, fr=fr, fe=fe, api=api,
                  svc=svc, db=db, unit=unit, integ=integ, at=at, ut=ut, evidence=evidence, doc=doc,
                  gap=gap, action=action, status=status))


add("US-01", "User (Translator / Chief Editor / Project Manager)",
    "As a user, I want to log in to the system so that I can access the functions available for my role.",
    "Valid credentials open the role workspace; invalid credentials are rejected with a generic message.",
    "FR-01 Authenticate an active user with email and password; FR-02 issue an HttpOnly JWT cookie; FR-03 reject invalid credentials without revealing whether the email exists.",
    "frontend/src/pages/LoginPage.tsx; frontend/src/auth/AuthContext.tsx",
    "POST /api/v1/auth/login; GET /api/v1/auth/me; POST /api/v1/auth/logout; GET /api/v1/auth/csrf",
    "AuthService; DatabaseUserDetailsService; JwtService; JwtAuthenticationFilter",
    "app_users", "AuthControllerIntegrationTest.validLoginReturnsUserAndSetsHttpOnlyCookie; invalidCredentialsAreRejectedWithGenericMessage",
    "frontend/e2e/auth.spec.ts (login/logout and role routes); AuthControllerIntegrationTest",
    "AT-01 (see ACCEPTANCE_TEST_CASES.xlsx)", "UT-01 (PENDING HUMAN TESTING)",
    "final-delivery/testing/logs/; final-delivery/testing/screenshots/",
    "§1, §2, §6, §7", "None found. Demo credentials are documented; production secrets remain external.",
    "No action. Re-run after any auth change.")

add("US-02", "User (all roles)",
    "As a user, I want the system to identify my role after login so that I can access the appropriate functionality.",
    "After login each role reaches only its role-relevant UI and API; a foreign workspace returns 403.",
    "FR-04 Map the database role to a workspace route; FR-05 enforce role checks in Spring Security and protected React routes; FR-06 deny cross-role API calls.",
    "frontend/src/App.tsx; frontend/src/auth/ProtectedRoute.tsx; frontend/src/lib/roles.ts",
    "All /api/v1/translator/**, /api/v1/chief-editor/**, /api/v1/project-manager/** routes",
    "SecurityConfig; AuthenticatedUser; role checks in services",
    "app_users.role", "frontend/src/lib/roles.test.ts (maps every backend role); navigation.test.tsx",
    "AuthControllerIntegrationTest; TranslatorActivityControllerIntegrationTest.rejectsWrongRoleAtHttpBoundary; frontend/e2e/auth.spec.ts",
    "AT-02", "UT-02 (PENDING HUMAN TESTING)", "final-delivery/testing/logs/backend-tests.txt; browser evidence",
    "§1, §2, §6, §7", "None found. Route guards are a second layer; the backend remains authoritative.",
    "No action.")

add("US-03", "Translator",
    "As a translator, I want to view my assigned activities so that I know which texts I am responsible for.",
    "The translator sees only assigned activities with project, number, name, role and status.",
    "FR-07 List activities scoped to the signed-in translator's assignments; FR-08 show responsible/supporting role and progress summary.",
    "frontend/src/pages/TranslatorActivitiesPage.tsx",
    "GET /api/v1/translator/activities", "TranslatorActivityService.list",
    "activities; activity_translators; projects; work_records",
    "TranslatorActivitiesPage.test.tsx (empty, populated, filters, errors)",
    "TranslatorActivityControllerIntegrationTest.translatorSeesOnlyAssignedActivities; frontend/e2e/sprint3.spec.ts",
    "AT-03", "UT-03 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-activities.png",
    "§1, §2, §6, §7", "Reported daily volume is not verified unique text coverage; this is disclosed in the UI.",
    "No action.")

add("US-04", "Translator",
    "As a translator, I want to view the details of an activity so that I know the project, activity number, activity name, and current progress.",
    "Detail shows project, number, name, status, personal recorded volume and record history.",
    "FR-09 Return activity detail only for an assigned translator; FR-10 include personal records and cumulative volume; FR-11 expose server-computed action permissions.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx",
    "GET /api/v1/translator/activities/{activityId}", "TranslatorActivityService.detail",
    "activities; projects; activity_translators; work_records; weekly_estimates",
    "TranslatorActivityDetailPage.test.tsx (overview, history, empty states)",
    "TranslatorActivityControllerIntegrationTest.translatorCanViewAssignedActivityDetailsAndProgress; translatorCannotViewUnassignedActivityDetails",
    "AT-04", "UT-04 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-activity-detail.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("US-05", "Translator",
    "As a translator, I want to find an activity by its number or name so that I can quickly record my work.",
    "A valid number/name query returns the matching assigned activity; an unknown query returns an empty state.",
    "FR-12 Server-side q search on activity number or name inside the assigned set; FR-13 preserve search in the URL.",
    "frontend/src/pages/TranslatorActivitiesPage.tsx",
    "GET /api/v1/translator/activities?q=", "TranslatorActivityService.list",
    "activities; activity_translators", "TranslatorActivitiesPage.test.tsx (search and no-results)",
    "TranslatorActivityControllerIntegrationTest.translatorCanSearchAssignedActivitiesByNumberOrName",
    "AT-05", "UT-05 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-search.png",
    "§1, §2, §6, §7", "Search is limited to the translator's own assignments by design.",
    "No action.")

add("US-06", "Translator",
    "As a translator, I want to record the amount of text translated each day so that my progress is available to the project manager.",
    "A daily record with date, pages and optional hours is saved once per translator/activity/date and appears in progress.",
    "FR-14 Validate assignment, date and non-negative volume; FR-15 enforce one record per translator/activity/date; FR-16 move ASSIGNED to IN_PROGRESS on first record.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (daily section)",
    "POST /api/v1/translator/activities/{activityId}/work-records; PUT /api/v1/translator/activities/{activityId}/work-records/{recordId}",
    "TranslatorActivityService.saveRecord",
    "work_records; activities; activity_translators",
    "TranslatorActivityDetailPage.test.tsx (save confirmation, validation); work-presentation.test.ts",
    "TranslatorActivityControllerIntegrationTest.translatorCanCreateDailyWorkRecordAndProgressUpdates; duplicateDailyWorkRecordIsRejected; futureDailyWorkRecordDateIsRejected; TranslatorActivityPostgresIntegrationTest",
    "AT-06", "UT-06 (PENDING HUMAN TESTING)", "final-delivery/testing/logs/backend-tests.txt",
    "§1, §2, §6, §7", "Volume is reported, not verified unique coverage.", "No action.")

add("US-07", "Translator",
    "As a translator, I want to update my daily work record so that I can correct incorrect information.",
    "An owned record can be changed only after a Project Manager approves a one-time edit request; the new value persists and reuse is denied.",
    "FR-17 Require a reason and manager approval before editing an existing record; FR-18 consume the approval once; FR-19 keep history and reject foreign records.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx; frontend/src/components/TranslatorNotificationCenter.tsx",
    "POST /api/v1/translator/activities/{activityId}/work-records/{recordId}/edit-requests; PUT /api/v1/translator/activities/{activityId}/work-records/{recordId}",
    "WorkRecordEditService; TranslatorActivityService.updateRecord",
    "work_record_edit_requests; work_records; notifications",
    "TranslatorActivityDetailPage.test.tsx (does not send update without approval); ProjectManagerRequestsPage.test.tsx",
    "TranslatorActivityControllerIntegrationTest.translatorCanEditOwnDailyWorkRecordWithoutChangingDate; editDailyWorkRecordWithoutCsrfIsRejected; WorkRecordEditService tests",
    "AT-07", "UT-07 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-edit-request.png",
    "§1, §2, §6, §7", "Direct editing is deliberately replaced by a controlled one-time approval. This is a documented product rule, not a missing capability.",
    "No action; retain the rule in the acceptance explanation.")

add("US-08", "Translator",
    "As a translator, I want to receive a reminder when I have not recorded my daily work so that I do not forget to report it.",
    "A due assignment with no record for the business day receives one persisted reminder; recording work or reading the reminder removes its relevance.",
    "FR-20 Evaluate due daily work hourly; FR-21 persist notifications with a dedupe key; FR-22 show only relevant unread reminders with a destination.",
    "frontend/src/components/TranslatorNotificationCenter.tsx; frontend/src/pages/TranslatorActivitiesPage.tsx",
    "GET /api/v1/translator/reminders; POST /api/v1/translator/reminders/{id}/read",
    "ReminderService; NotificationWriter", "notifications; activities; activity_translators; work_records",
    "TranslatorNotificationCenter/notification tests; TranslatorActivitiesPage.test.tsx (notification failure is non-blocking)",
    "ReminderServiceIntegrationTest.cutoffsAndRepeatedRunsProduceOneRelevantReminderPerRequirement; reminderApiEnforcesRoleOwnershipAndCsrf",
    "AT-08", "UT-08 (PENDING HUMAN TESTING)", "final-delivery/testing/logs/backend-tests.txt",
    "§1, §2, §6, §7", "Reminder day boundary follows the configured Asia/Almaty business zone.",
    "No action.")

add("US-09", "Translator",
    "As a translator, I want to enter the remaining text volume every week so that the system can calculate the expected total work.",
    "The current Monday-Sunday estimate is upserted for the responsible translator and used for the estimated total.",
    "FR-23 Require responsible assignment and an active activity; FR-24 upsert one estimate per week; FR-25 snapshot completed volume for estimated total.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (estimate section)",
    "GET/POST /api/v1/translator/activities/{activityId}/weekly-estimates/current",
    "TranslatorProgressService", "weekly_estimates; activities",
    "TranslatorActivityDetailPage.test.tsx (weekly estimate save, history); work-presentation.test.ts",
    "TranslatorProgressServiceTest; TranslatorActivityControllerIntegrationTest.responsibleTranslatorUpdatesOneEstimateForCurrentWeek; yearBoundaryUsesMondayInAlmatyAndPersistsOneCurrentEstimate",
    "AT-09", "UT-09 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-estimate.png",
    "§1, §2, §6, §7", "Supporting translators can read but not set the authoritative estimate.",
    "No action.")

add("US-10", "Translator",
    "As a translator, I want to receive a reminder when I have not entered my weekly remaining text estimate so that the report is submitted on time.",
    "A due week without an estimate receives one weekly reminder; a saved estimate removes the reminder.",
    "FR-26 Evaluate weekly estimate reminders; FR-27 distinguish daily and weekly reminder types; FR-28 link the reminder to the estimate section.",
    "frontend/src/components/TranslatorNotificationCenter.tsx; frontend/src/pages/TranslatorActivityDetailPage.tsx",
    "GET /api/v1/translator/reminders", "ReminderService", "notifications; weekly_estimates; activity_translators",
    "TranslatorActivityDetailPage.test.tsx (opens weekly estimate from reminder link)",
    "ReminderServiceIntegrationTest.cutoffsAndRepeatedRunsProduceOneRelevantReminderPerRequirement; satisfyingDailyAndWeeklyRequirementsHidesReminders",
    "AT-10", "UT-10 (PENDING HUMAN TESTING)", "final-delivery/testing/logs/backend-tests.txt",
    "§1, §2, §6, §7", "None found.", "No action.")

add("US-11", "Translator",
    "As a translator, I want an activity to be marked as finished when the remaining text volume reaches zero so that I no longer need to submit remaining-volume reports.",
    "An explicit Finish with a saved current-week zero moves the activity to FINISHED; non-zero or non-responsible attempts are rejected.",
    "FR-29 Require current-week zero estimate and responsible ownership; FR-30 lock the activity and transition to FINISHED; FR-31 stop further record writes.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (Finish confirmation)",
    "POST /api/v1/translator/activities/{activityId}/finish", "TranslatorProgressService.finish",
    "activities; weekly_estimates; activity_translators",
    "TranslatorActivityDetailPage.test.tsx (confirms finish, locks records)",
    "TranslatorProgressServiceTest.finishAndSubmitRequireCurrentZeroAndCreateOneReview; assistantAndUnassignedTranslatorCannotFinishOrSubmit",
    "AT-11", "UT-11 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-finish.png",
    "§1, §2, §6, §7", "Finish is explicit; zero alone does not auto-complete. This protects the review workflow.",
    "No action.")

add("US-12", "Translator",
    "As a translator, I want to send translated texts to the Chief Editor every Friday so that my work can be checked.",
    "A responsible translator can send a weekly version while active or a final version after Finish; the review appears in the assigned editor's queue.",
    "FR-32 Validate PDF/DOCX bytes and size; FR-33 create an immutable review cycle; FR-34 notify/route to the responsible Chief Editor.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (versions section)",
    "POST /api/v1/translator/activities/{activityId}/reviews (weekly/final submission)",
    "TranslatorProgressService; DocumentUploadService; PrivateDocumentStorageService",
    "reviews; activities; activity_translators; notifications",
    "TranslatorActivityDetailPage.test.tsx (uploads weekly/final versions)",
    "TranslatorProgressServiceTest; ChiefEditorReviewControllerIntegrationTest; frontend/e2e/sprint4.spec.ts (cross-role submission)",
    "AT-12", "UT-12 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-submit.png",
    "§1, §2, §6, §7", "Files are stored privately; the reviewer receives a download/preview, not a public URL.",
    "No action.")

add("US-13", "Translator",
    "As a translator, I want to open the Chief Editor's correction request on my submitted version so that I know exactly what to fix and how many pages to redo.",
    "The responsible translator sees feedback, marks and exact correction pages for a returned version; other users are denied.",
    "FR-35 Scope review reads to the responsible translator or recorded editor; FR-36 show correction page numbers and feedback; FR-37 expose immutable cycle history.",
    "frontend/src/components/TranslatorReviewHistory.tsx; frontend/src/pages/TranslatorActivityDetailPage.tsx",
    "GET /api/v1/translator/activities/{activityId}/reviews; GET /api/v1/reviews/{reviewId}; GET /api/v1/reviews/{reviewId}/annotations",
    "TranslatorReviewService; ChiefEditorReviewService", "reviews; review_annotations; activities",
    "TranslatorActivityDetailPage.test.tsx (correction feedback and downloads); correction-pages.test.ts",
    "ChiefEditorReviewControllerIntegrationTest.reviewHistoryIsHiddenFromAssistantsAndUnassignedTranslators; responsibleTranslatorAndAssignedEditorCanReadHistoryAndDownloadDocx",
    "AT-13", "UT-13 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-correction.png",
    "§1, §2, §6, §7", "In-app marks are PDF-only; DOCX feedback is textual/download-only.",
    "No action; disclose the DOCX limitation in the report.")

add("US-14", "Translator",
    "As a translator, I want to record rework pages and working time and send a corrected version so that the identified mistakes are fixed without inflating first-time translated pages.",
    "Rework pages reduce only outstanding rework; excess pages are rejected; a corrected upload creates the next cycle and preserves prior cycles.",
    "FR-38 Track rework separately from translated pages; FR-39 validate against outstanding correction pages; FR-40 require an open correction and responsible ownership for resubmission.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (rework and corrected upload)",
    "POST /api/v1/translator/activities/{activityId}/work-records (reworkPages); POST /api/v1/translator/activities/{activityId}/reviews (correction)",
    "TranslatorActivityService; TranslatorProgressService", "work_records; reviews; activities",
    "TranslatorActivityDetailPage.test.tsx (records rework without counting first-time pages)",
    "TranslatorProgressServiceTest.reworkPagesReduceOnlyTheOutstandingCorrection; correctionResubmissionCreatesNextImmutableReviewCycle; frontend/e2e/sprint4.spec.ts",
    "AT-14", "UT-14 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-rework.png",
    "§1, §2, §6, §7", "Rework is page-based even when the activity volume unit is not pages; this is a known limitation of the current release.",
    "Document the limitation; do not claim non-page rework support.")

add("US-15", "Chief Editor",
    "As a Chief Editor, I want to find my assigned projects and see whether I am responsible or assisting so that I know which project I own before opening its checks.",
    "Assigned projects show responsible/assisting role; foreign projects are hidden; selecting a project shows its reviews.",
    "FR-41 List project assignments for the signed-in editor; FR-42 distinguish responsible vs assisting; FR-43 scope queues to project ownership.",
    "frontend/src/pages/ChiefEditorProjectsPage.tsx",
    "GET /api/v1/chief-editor/projects; GET /api/v1/chief-editor/reviews?projectId=",
    "ChiefEditorDashboardService", "projects; project_chief_editors; reviews",
    "ChiefEditorProjectsPage.test.tsx (responsible names, filters)",
    "ChiefEditorReviewControllerIntegrationTest.projectsQueueAndWorkloadUseTheirDistinctCurrentAndRecordedOwnershipScopes; dashboardEndpointsEnforceRoleAndRejectUnsupportedQueueRequests",
    "AT-15", "UT-15 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-projects.png",
    "§1, §2, §6, §7", "Review ownership is recorded on the review; project assignment changes do not silently move an existing review.",
    "No action.")

add("US-16", "Chief Editor",
    "As a Chief Editor, I want to filter a selected project's open submissions by version kind and text so that I can find the version I need to check.",
    "Filters by Weekly/Final and search show cycle, marks and estimate state; no match shows an empty state.",
    "FR-44 Filter open reviews by kind and text; FR-45 show cycle, mark count and estimate-needed labels; FR-46 keep foreign reviews hidden.",
    "frontend/src/pages/ChiefEditorDashboardPage.tsx",
    "GET /api/v1/chief-editor/reviews?projectId=&kind=&q=", "ChiefEditorDashboardService",
    "reviews; activities; review_annotations",
    "ChiefEditorReviewFlow.test.tsx (queue filters and labels)",
    "ChiefEditorReviewControllerIntegrationTest.openReviewCanBeScheduledAndClosedOnlyOnce; dashboardEndpointsEnforceRole",
    "AT-16", "UT-16 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-queue.png",
    "§1, §2, §6, §7", "Queue is open-only; closed reviews are readable at their direct URL.",
    "No action; disclose closed-history limitation.")

add("US-17", "Chief Editor",
    "As a Chief Editor, I want to review the submitted PDF inside EasyLang, mark mistakes, leave feedback and record one decision so that the translator receives precise next steps and the version moves forward.",
    "Marks and feedback persist; one decision closes the review; missing return pages or a duplicate decision are rejected.",
    "FR-47 Render PDF with text/box marks; FR-48 link marks and comments; FR-49 record exactly one APPROVED or CORRECTION_REQUESTED decision; FR-50 derive correction page count from unique pages.",
    "frontend/src/pages/ChiefEditorReviewDetailPage.tsx; frontend/src/components/PdfReviewViewer.tsx",
    "GET /api/v1/chief-editor/reviews/{reviewId}; POST/PUT/DELETE /api/v1/chief-editor/reviews/{reviewId}/annotations; POST /api/v1/chief-editor/reviews/{reviewId}/decision",
    "ChiefEditorReviewService; ReviewAnnotationService", "reviews; review_annotations; activities; notifications",
    "ChiefEditorReviewFlow.test.tsx (marks, feedback, decisions, closed state); correction-pages.test.ts",
    "ChiefEditorReviewControllerIntegrationTest (mark/decision/immutability); ReviewCycleConcurrencyTest; frontend/e2e/sprint4.spec.ts",
    "AT-17", "UT-17 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-review.png; final-delivery/testing/logs/",
    "§1, §2, §6, §7", "DOCX is download-only; PDF is the in-app annotation format. This is explicit in the UI.",
    "No action; keep the DOCX honesty statement.")

add("US-18", "Chief Editor",
    "As a Chief Editor, I want to estimate how long a submitted version will take to check so that I can plan my weekly queue.",
    "A positive hours/minutes estimate is saved on an open review; zero/closed reviews are rejected; the translator sees the current estimate.",
    "FR-51 Validate positive checking time; FR-52 allow only the recorded editor on an open review; FR-53 expose the estimate to the queue, workload and translator.",
    "frontend/src/pages/ChiefEditorReviewDetailPage.tsx; frontend/src/pages/ChiefEditorWorkloadPage.tsx",
    "PUT /api/v1/chief-editor/reviews/{reviewId}/expected-time; GET /api/v1/chief-editor/workload",
    "ChiefEditorReviewService; ChiefEditorDashboardService", "reviews; chief_editor_availability",
    "ChiefEditorReviewFlow.test.tsx (saves hours and minutes)",
    "ChiefEditorReviewControllerIntegrationTest.expectedTimeAndCorrectionDecisionAreValidatedBeforeMutation; editorAvailabilityMakesTheWholeQueueComparisonHonest",
    "AT-18", "UT-18 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-estimate.png",
    "§1, §2, §6, §7", "None found.", "No action.")

for us, title in [("US-19", "Record Review Result"), ("US-20", "Record Mistakes"), ("US-21", "Send Version for Correction"), ("US-22", "Approve Corrected Version")]:
    add(us, "Chief Editor",
        f"Included in US-17: {title.lower()} is part of the single review decision flow.",
        "The merged US-17 flow stores one result, linked marks, feedback/pages and corrected-cycle approval; old IDs remain traceable.",
        "FR-54 Preserve the merged US-17 behavior; FR-55 keep old story IDs mapped to US-17 in the traceability matrix.",
        "frontend/src/pages/ChiefEditorReviewDetailPage.tsx",
        "Same endpoints as US-17", "ChiefEditorReviewService; ReviewAnnotationService",
        "reviews; review_annotations; activities",
        "ChiefEditorReviewFlow.test.tsx", "ChiefEditorReviewControllerIntegrationTest; Sprint 4 QA sheet rows US-19-22",
        f"AT-{us[3:]} (merged)", "UT-19-22 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-review.png",
        "§1, §2, §6, §7", "Merged row; no separate implementation is expected.",
        "Keep the merged mapping; do not duplicate functionality.")

add("US-23", "Chief Editor",
    "As a Chief Editor, I want to compare the estimated time of my whole open queue with my saved weekly availability and see unscored checks separately so that I can spot overload early.",
    "Known queue hours above availability show an over-week warning; higher availability clears it; unscored reviews remain separate and the forecast is marked incomplete.",
    "FR-56 Save weekly availability; FR-57 aggregate known open-queue hours; FR-58 separate missing estimates and mark incomplete forecasts.",
    "frontend/src/pages/ChiefEditorWorkloadPage.tsx; frontend/src/pages/ChiefEditorDashboardPage.tsx",
    "GET/PUT /api/v1/chief-editor/availability; GET /api/v1/chief-editor/workload",
    "ChiefEditorDashboardService", "chief_editor_availability; reviews",
    "ChiefEditorReviewFlow.test.tsx (known hours vs availability, unscored separate)",
    "ChiefEditorReviewControllerIntegrationTest.editorAvailabilityMakesTheWholeQueueComparisonHonest",
    "AT-23", "UT-23 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/editor-workload.png",
    "§1, §2, §6, §7", "No calendar due dates or automatic capacity inference; availability is manually saved.",
    "No action; disclose the planning limitation.")

add("S4-A", "Translator",
    "As a responsible translator, I want to send a weekly version on Friday while my activity stays active so that the editor can check progress and I can continue with next week's work.",
    "A weekly upload opens a Weekly review and keeps the activity active; a late send is accepted; a duplicate same file creates no new cycle; a weekly approval never completes the activity.",
    "FR-59 Allow weekly submission from ASSIGNED/IN_PROGRESS with a responsible editor; FR-60 deduplicate by document hash/week; FR-61 keep weekly approval non-terminal.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (weekly version)",
    "POST /api/v1/translator/activities/{activityId}/reviews (kind=WEEKLY)",
    "TranslatorProgressService; ChiefEditorReviewService", "reviews; activities; documents (private storage)",
    "TranslatorActivityDetailPage.test.tsx (uploads weekly version without finishing)",
    "TranslatorProgressServiceTest.weeklyVersionKeepsActivityActiveAndSupportsMarksAndReturn; frontend/e2e/sprint4.spec.ts",
    "AT-S4A", "UT-S4A (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-weekly.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("S4-B", "Translator",
    "As a responsible translator, I want to see remaining pages, unfinished rework and the total separately so that correction work reduces only itself and is not counted as new translation.",
    "Normal remaining, unfinished rework and total are shown separately; rework reduces only outstanding rework; hours still count as work time.",
    "FR-62 Compute a distinct rework summary; FR-63 preserve first-time translated volume; FR-64 show estimate history without rewriting it.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx; frontend/src/lib/work-presentation.ts",
    "GET /api/v1/translator/activities/{activityId}", "TranslatorActivityService",
    "reviews; work_records; weekly_estimates", "work-presentation.test.ts (remaining/rework/total); TranslatorActivityDetailPage.test.tsx",
    "TranslatorProgressServiceTest.reworkPagesReduceOnlyTheOutstandingCorrection; Sprint 4 QA sheet S4-B rows",
    "AT-S4B", "UT-S4B (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-rework.png",
    "§1, §2, §6, §7", "Rework is page-based; see US-14 limitation.", "Disclose the page-based limitation.")

add("S4-C", "Translator",
    "As a translator, I want to explain why an existing daily work record needs a change and use a granted one-time edit so that my work log stays accurate.",
    "A blank reason, foreign record or inactive activity is rejected; an approved request allows exactly one edit; reuse is denied.",
    "FR-65 Require a reason and owned active record; FR-66 create one pending request; FR-67 consume approval on the first successful edit.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx; frontend/src/components/TranslatorNotificationCenter.tsx",
    "POST /api/v1/translator/activities/{activityId}/work-records/{recordId}/edit-requests; PUT /api/v1/translator/activities/{activityId}/work-records/{recordId}",
    "WorkRecordEditService; TranslatorActivityService", "work_record_edit_requests; work_records; notifications",
    "TranslatorActivityDetailPage.test.tsx (does not send update without approval)",
    "WorkRecordEditService integration tests; editDailyWorkRecordWithoutCsrfIsRejected",
    "AT-S4C", "UT-S4C (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-edit-request.png",
    "§1, §2, §6, §7", "One approval is intentionally single-use.", "No action.")

add("S4-D", "Project Manager",
    "As a Project Manager, I want to review a translator's reason and approve or decline an edit request for my project so that corrections are controlled and auditable.",
    "The manager sees only requests in owned projects; one decision notifies the translator; foreign or already-decided requests are rejected.",
    "FR-68 Scope requests to manager-owned projects; FR-69 record one decision; FR-70 notify the translator with a dedupe key.",
    "frontend/src/pages/ProjectManagerRequestsPage.tsx",
    "GET /api/v1/project-manager/work-record-edit-requests; POST /api/v1/project-manager/work-record-edit-requests/{requestId}/decision",
    "WorkRecordEditService; NotificationWriter", "work_record_edit_requests; projects; notifications",
    "ProjectManagerRequestsPage.test.tsx (reason and one-time approval)",
    "WorkRecordEditService integration tests; frontend/e2e/ux-cross-role-edit.spec.ts",
    "AT-S4D", "UT-S4D (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-requests.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("S4-E", "Translator",
    "As a translator, I want to read past and current notifications with their full context so that I can return to important work requests after I have seen them.",
    "Read and past notifications remain until explicitly deleted; opening one marks it read; another user's notification is hidden.",
    "FR-71 Paginate owned notification history; FR-72 preserve context and destination; FR-73 read-all and single delete affect only intended items.",
    "frontend/src/components/TranslatorNotificationCenter.tsx",
    "GET /api/v1/notifications; POST /api/v1/notifications/read-all; POST /api/v1/notifications/{id}/read; DELETE /api/v1/notifications/{notificationId}",
    "NotificationHistoryService", "notifications",
    "TranslatorNotificationCenter tests; TranslatorActivitiesPage.test.tsx",
    "NotificationHistoryService integration tests; notificationHistoryRetainsReadItemsUntilOwnerDeletesThem",
    "AT-S4E", "UT-S4E (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/notifications.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("S4-F", "Translator",
    "As a responsible translator, I want confirmation and the current checking estimate after sending my final version so that I know it arrived and what happens next.",
    "A final submission shows a receipt with activity identity; editor time and correction state refresh; a stale receipt does not hide a correction.",
    "FR-74 Show a final-submission receipt; FR-75 refresh current review state; FR-76 route a correction to the active correction screen.",
    "frontend/src/pages/TranslatorActivityDetailPage.tsx (final receipt)",
    "POST /api/v1/translator/activities/{activityId}/reviews; GET /api/v1/translator/activities/{activityId}/reviews",
    "TranslatorProgressService; TranslatorReviewService", "reviews; activities; notifications",
    "TranslatorActivityDetailPage.test.tsx (finish/submit/receipt)",
    "TranslatorProgressServiceTest; frontend/e2e/sprint4.spec.ts",
    "AT-S4F", "UT-S4F (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/translator-receipt.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("US-24", "Project Manager",
    "As a project manager, I want to create and view my projects and create activities within them so that I can organize translation work and monitor each project's status.",
    "Owned projects appear in the manager list with status; a new project and a draft/assigned activity are visible under it.",
    "FR-77 Create/read/update owned projects; FR-78 create draft activities with planned dates; FR-79 derive project status from activities.",
    "frontend/src/pages/ManagerProjectsPage.tsx; frontend/src/pages/ManagerProjectDetailPage.tsx; frontend/src/pages/ManagerNewActivityPage.tsx",
    "GET/POST /api/v1/project-manager/projects; GET/PUT /api/v1/project-manager/projects/{projectId}; POST /api/v1/project-manager/projects/{projectId}/activities",
    "ManagerProjectService", "projects; activities; activity_translators",
    "ManagerProjectsFlow.test.tsx (create project/activity, draft, edit)",
    "ManagerProjectServiceIntegrationTest.createsProjectAndDraftThenAssignsOneResponsibleTranslator; protectsOwnershipAndRejectsInvalidDatesAndDuplicateNumbers",
    "AT-24", "UT-24 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-projects.png",
    "§1, §2, §6, §7", "Past planned dates are allowed; due date must not precede start date.",
    "No action.")

add("US-25", "Project Manager",
    "As a project manager, I want to assign a responsible translator to an activity so that every activity has a person responsible for it.",
    "One responsible translator is saved; the activity becomes ASSIGNED; duplicate responsibility is rejected.",
    "FR-80 Assign one responsible translator with ownership and quota checks; FR-81 move DRAFT to ASSIGNED; FR-82 prevent two responsible assignments.",
    "frontend/src/components/ManagerTeamPicker.tsx; frontend/src/pages/ManagerActivityDetailPage.tsx",
    "POST /api/v1/project-manager/projects/{projectId}/activities/{activityId}/responsible; POST .../team",
    "ManagerProjectService", "activity_translators; activities; app_users",
    "ManagerTeamPicker/ManagerProjectsFlow tests (assign team)",
    "ManagerProjectServiceIntegrationTest.createsTeamInOneFlowAndEditsProjectAndActivityIncludingPastDates; limitsActiveResponsibleAssignmentsToFive; V9 constraint",
    "AT-25", "UT-25 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-team.png",
    "§1, §2, §6, §7", "A translator may have at most five active responsible activities.",
    "No action.")

add("US-26", "Project Manager",
    "As a project manager, I want to see when a translator is available so that I can assign activities without creating scheduling conflicts.",
    "The availability view shows open assignments, planned-date overlaps and a supporting-here state; filters narrow by project/activity/availability.",
    "FR-83 Derive availability from open assignments and planned dates; FR-84 flag overlapping assignments; FR-85 exclude ineligible replacements.",
    "frontend/src/pages/ProjectManagerDashboardPage.tsx (Availability view)",
    "GET /api/v1/project-manager/dashboard; GET /api/v1/project-manager/translators",
    "ProjectManagerService; ManagerProjectService", "activity_translators; activities; projects",
    "ProjectManagerDashboardPage.test.tsx (separates Assignments, Availability, People; filters)",
    "ManagerProjectServiceIntegrationTest.rejectsReplacementWhoAlreadyHasActiveWork; ProjectManagerServiceIntegrationTest",
    "AT-26", "UT-26 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-availability.png",
    "§1, §2, §6, §7", "Availability is derived from planned dates, not a time-off calendar; the UI says so.",
    "Do not claim time-off scheduling.")

add("US-27", "Project Manager",
    "As a project manager, I want to see the other activities assigned to a translator so that I can understand their current workload.",
    "The workload/decision desk shows open assignments, responsible count and other work for a candidate, including closed work separately.",
    "FR-86 Show other assigned activities; FR-87 distinguish open/closed and responsible/supporting; FR-88 show quota usage.",
    "frontend/src/pages/ProjectManagerDashboardPage.tsx (Assignments view)",
    "GET /api/v1/project-manager/dashboard; GET /api/v1/project-manager/translators",
    "ProjectManagerService", "activity_translators; activities",
    "ProjectManagerDashboardPage.test.tsx (candidate workload and replacement context)",
    "ProjectManagerServiceIntegrationTest.replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments",
    "AT-27", "UT-27 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-workload.png",
    "§1, §2, §6, §7", "None found.", "No action.")

add("US-28", "Project Manager",
    "As a project manager, I want to replace the responsible translator when necessary so that the activity can continue without major delays.",
    "A replacement is saved without creating a second responsible assignment; ineligible or conflicting replacements are rejected with a reason.",
    "FR-89 Replace the responsible assignment atomically; FR-90 enforce ownership, active account and quota; FR-91 keep recorded work/history.",
    "frontend/src/pages/ProjectManagerDashboardPage.tsx (replacement confirmation)",
    "PUT /api/v1/project-manager/activities/{activityId}/responsible-translator",
    "ProjectManagerService", "activity_translators; work_records",
    "ProjectManagerDashboardPage.test.tsx (replacement dialog and server reason)",
    "ProjectManagerServiceIntegrationTest.replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments; rejectsReplacementWhoAlreadyHasActiveWork; allowsAnExistingSupportingTranslatorToTakeOverEvenWithOtherOpenWork",
    "AT-28", "UT-28 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-replace.png",
    "§1, §2, §6, §7", "Replacement does not rewrite historical records.", "No action.")

add("US-29", "Project Manager",
    "As a project manager, I want to assign an available Chief Editor from another project when the current editor is overloaded so that checking work can continue.",
    "An additional editor from another project with known spare capacity is assigned as assisting; the responsible editor stays unchanged; review transfer is audited.",
    "FR-92 List editor workload/candidates; FR-93 assign an assisting editor; FR-94 transfer a selected open review with an audit record.",
    "frontend/src/pages/ProjectManagerEditorsPage.tsx",
    "GET /api/v1/project-manager/chief-editors/projects; GET /api/v1/project-manager/chief-editors/workload; POST /api/v1/project-manager/projects/{projectId}/additional-editors; POST /api/v1/project-manager/projects/{projectId}/reviews/{reviewId}/reassign-editor",
    "ManagerEditorService; ChiefEditorAssignmentService", "project_chief_editors; reviews; review_transfers",
    "ProjectManagerEditorsPage.test.tsx (assignment and transfer confirmation)",
    "ManagerEditorIntegrationTest.assignsAdditionalEditorWithoutChangingEitherResponsibleAssignment; transfersOpenReviewAndPreservesAuditAndEditorRights",
    "AT-29", "UT-29 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-editors.png",
    "§1, §2, §6, §7", "Transfer does not reserve weekly capacity; the UI states this.",
    "No action.")

add("US-30", "Project Manager",
    "As a project manager, I want to view hours spent, completed text volume, and remaining text volume so that I can monitor activity progress.",
    "The activity progress page shows hours, translated volume, remaining volume, rework, record counts and missing-hours/estimate states honestly.",
    "FR-95 Aggregate work records independently of current assignments; FR-96 separate rework; FR-97 preserve unknown vs zero; FR-98 show latest estimate and weekly history.",
    "frontend/src/pages/ManagerActivityProgressPage.tsx; frontend/src/pages/ProjectManagerProgressPage.tsx",
    "GET /api/v1/project-manager/activities; GET /api/v1/project-manager/activities/{activityId}/progress",
    "ManagerProgressService", "work_records; weekly_estimates; activities; activity_translators",
    "ManagerActivityProgressPage.test.tsx; ProjectManagerProgressPage.test.tsx",
    "ManagerProgressIntegrationTest (historical records, unknown/zero, latest estimate); frontend/e2e/sprint4.spec.ts (manager view)",
    "AT-30", "UT-30 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-progress.png",
    "§1, §2, §6, §7", "Reported volume is not verified unique coverage.", "No action.")

add("US-31", "Project Manager",
    "As a project manager, I want to view the estimated total work for an activity so that I can compare expected work with actual progress.",
    "Estimated total = completed-volume snapshot + saved remaining volume; legacy estimates without a snapshot are not invented.",
    "FR-99 Snapshot completed volume when saving an estimate; FR-100 expose estimated total and label missing snapshots.",
    "frontend/src/pages/ManagerActivityProgressPage.tsx",
    "GET /api/v1/project-manager/activities/{activityId}/progress", "ManagerProgressService",
    "weekly_estimates; work_records", "ManagerActivityProgressPage.test.tsx (estimated total and legacy unknown)",
    "ManagerProgressIntegrationTest; ignoresLegacyEstimatesWithoutCompletedVolumeSnapshot",
    "AT-31", "UT-31 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-estimated-total.png",
    "§1, §2, §6, §7", "Legacy estimates are shown as unknown rather than backfilled.", "No action.")

add("US-32", "Project Manager",
    "As a project manager, I want the system to identify activities with increasing estimated total work or very low progress so that I can detect problems early.",
    "Rising estimates, low progress and missing work are flagged with named thresholds; healthy/finished activities are not flagged.",
    "FR-101 Compute risk signals from estimates and records; FR-102 return thresholds with the response; FR-103 order by severity.",
    "frontend/src/pages/ProjectManagerMonitoringPage.tsx",
    "GET /api/v1/project-manager/monitoring/problem-activities", "ProjectMonitoringService",
    "weekly_estimates; work_records; activities; activity_translators",
    "ProjectManagerMonitoringPage.test.tsx (flagged reasons and unit-aware amounts)",
    "ProjectMonitoringServiceIntegrationTest.flagsRisingEstimatesLowProgressAndMissingWorkButNotHealthyOrFinishedActivities",
    "AT-32", "UT-32 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-monitoring.png",
    "§1, §2, §6, §7", "Thresholds are product rules (7 days, 15%, 5%, 5%/1 unit); they are disclosed in the UI.",
    "No action.")

add("US-33", "Project Manager",
    "As a project manager, I want the system to identify translators who make many mistakes or work slowly so that I can take corrective actions and improve project performance.",
    "Review correction rate and pace identify translators; units are not mixed; missing data is shown honestly.",
    "FR-104 Aggregate mistakes/redo and timed output by translator and unit; FR-105 compare pace within the same unit; FR-106 expose reasons and data gaps.",
    "frontend/src/pages/ProjectManagerPerformancePage.tsx",
    "GET /api/v1/project-manager/monitoring/translator-performance", "ProjectMonitoringService",
    "reviews; review_annotations; work_records; weekly_estimates; activity_translators",
    "ProjectManagerPerformancePage.test.tsx (flagged translators, retries)",
    "ProjectMonitoringServiceIntegrationTest.identifiesTranslatorsWithManyMistakesAndSlowPace",
    "AT-33", "UT-33 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-performance.png",
    "§1, §2, §6, §7", "Thresholds are disclosed product rules; missing data is not guessed.", "No action.")

add("US-34", "All stakeholders",
    "As a stakeholder it is convenient to divide the names of the elements into structured types of elements.",
    "Every translated, remaining and estimated volume is reported in pages for both the Project Manager and the Translator; rework keeps a separate page count.",
    "FR-107 Persist a page-based volume unit; FR-108 normalize legacy values; FR-109 remove the Pages/Words/Characters/Lines selector so no role can display a different unit.",
    "frontend/src/pages/ManagerProjectDetailPage.tsx; frontend/src/pages/ManagerNewActivityPage.tsx; frontend/src/pages/ManagerActivityDetailPage.tsx; frontend/src/pages/TranslatorActivityDetailPage.tsx",
    "POST /api/v1/project-manager/projects/{projectId}/activities; PUT /api/v1/project-manager/projects/{projectId}/activities/{activityId}",
    "ManagerProjectService; ProjectMonitoringService", "activities.volume_unit (V15, normalized and locked by V16)",
    "ManagerProjectsFlow.test.tsx (activity payload has no volume unit)",
    "ManagerProjectServiceIntegrationTest.alwaysStoresPagesAsTheVolumeUnit; V16 constraint",
    "AT-34", "UT-34 (PENDING HUMAN TESTING)", "final-delivery/testing/screenshots/manager-volume-unit.png",
    "§1, §2, §4, §6, §7", "The earlier structured-unit experiment made the Manager show words while the Translator showed pages. V16 and the pages-only UI remove that mismatch; the screenshot predates the change.",
    "Recapture the manager activity form if the submission needs a current screenshot.")

# ---- workbook ----
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Traceability Matrix"
header_fill = PatternFill("solid", fgColor="1F4E78")
header_font = Font(bold=True, color="FFFFFF", name="Calibri", size=10)
thin = Side(style="thin", color="BFBFBF")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
ws.append(HEADERS)
for c in range(1, len(HEADERS) + 1):
    cell = ws.cell(1, c)
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(wrap_text=True, vertical="center")
    cell.border = border
for row in S:
    ws.append([row["us"], row["role"], row["original"], row["acceptance"], row["fr"], row["status"],
               row["fe"], row["api"], row["svc"], row["db"], row["unit"], row["integ"], row["at"], row["ut"],
               row["evidence"], row["doc"], row["gap"], row["action"]])
widths = [9, 20, 52, 48, 44, 16, 40, 44, 30, 32, 42, 50, 20, 25, 38, 18, 48, 36]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for r in range(2, ws.max_row + 1):
    for c in range(1, len(HEADERS) + 1):
        cell = ws.cell(r, c)
        cell.alignment = Alignment(wrap_text=True, vertical="top")
        cell.border = border
        cell.font = Font(name="Calibri", size=9)
    status = ws.cell(r, 6).value
    colour = {"IMPLEMENTED": "C6EFCE", "PARTIAL": "FFEB9C", "MISSING": "FFC7CE", "NOT VERIFIED": "D9E1F2"}.get(status)
    if colour:
        for c in (6,):
            ws.cell(r, c).fill = PatternFill("solid", fgColor=colour)
ws.freeze_panes = "C2"
ws.auto_filter.ref = f"A1:R{ws.max_row}"

summary = wb.create_sheet("Summary")
summary.append(["EasyLang final User Story traceability"])
summary["A1"].font = Font(bold=True, size=14)
summary.append(["Source", "final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx", "main sheet"])
summary.append(["Workbook rows", len(S), "34 numbered rows (19-22 merged into US-17) + 6 Sprint 4 additions"])
summary.append(["Unique stories", 36, "30 numbered distinct + 6 Sprint 4 additions"])
from collections import Counter
counts = Counter(x["status"] for x in S)
for k in ["IMPLEMENTED", "PARTIAL", "MISSING", "NOT VERIFIED"]:
    summary.append([k, counts.get(k, 0)])
summary.append(["Audit date", "2026-12-08"])
summary.append(["Baseline commit", "09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76"])
for r in range(1, summary.max_row + 1):
    for c in range(1, 4):
        summary.cell(r, c).alignment = Alignment(wrap_text=True, vertical="top")
summary.column_dimensions["A"].width = 24
summary.column_dimensions["B"].width = 92
summary.column_dimensions["C"].width = 50

out = OUT / "USER_STORY_TRACEABILITY.xlsx"
wb.save(out)
print("wrote", out, "rows", len(S))

# ---- markdown audit ----
md = ["# EasyLang User Story Audit", "",
      "Audit date: 2026-12-08. Baseline commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76`.",
      "",
      "Source of truth: `final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx`, sheet `main`.",
      "The sheet contains 34 numbered rows plus six Sprint 4 additions (S4-A to S4-F). Rows 19-22 are explicitly",
      "marked as included in US-17; they are retained in the matrix for ID traceability but are not counted as",
      "six additional implementations. Unique stories therefore equal 36: 30 numbered distinct stories + 6 additions.",
      "",
      "Status vocabulary: IMPLEMENTED / PARTIAL / MISSING / NOT VERIFIED. IMPLEMENTED means code, an automated",
      "check and either an executed acceptance scenario or a mandatory UI workflow were confirmed; a file alone",
      "was not accepted as evidence.",
      "",
      "## Result summary", "",
      f"- IMPLEMENTED: {counts.get('IMPLEMENTED', 0)} rows",
      f"- PARTIAL: {counts.get('PARTIAL', 0)} rows",
      f"- MISSING: {counts.get('MISSING', 0)} rows",
      f"- NOT VERIFIED: {counts.get('NOT VERIFIED', 0)} rows",
      "",
      "## Confirmed gaps found during Stage 2", "",
      "1. **US-34 (volume unit) was partially implemented, then standardized on pages.** V15 added an activity",
      "   unit and the manager could select Pages/Words/Characters/Lines, but the Translator always showed pages,",
      "   so one activity displayed words to the manager and pages to the translator. V16 normalizes every row to",
      "   `PAGES`, the check constraint allows only `PAGES`, and the unit selector is gone from both manager forms.",
      "2. **No public deployment or public mock-up repository is present.** Localhost is not a public link for the",
      "   teacher. This is a submission blocker outside code; it is recorded in `REMAINING_BLOCKERS.md`.",
      "3. **Human Usability Testing evidence is not available.** All usability protocols are prepared and marked",
      "   PENDING HUMAN TESTING; no participant names, times or feedback were invented.",
      "4. **DOCX in-app annotation is not implemented.** DOCX is download-only by design; the UI and reports state",
      "   this honestly. PDF is the annotation format required by the implemented story acceptance.",
      "5. **Rework is a separate page count.** First-time translation and rework are never added together; rework",
      "   has its own outstanding/total fields in both the Translator and Manager views.",
      "6. **The remote `origin/main` is two commits ahead of the audited baseline.** The two commits include a",
      "   large `styles.css` deletion and preview files. They were not merged because the owner did not authorize",
      "   a merge and the change would regress the current UI; this is recorded in the baseline report.",
      "",
      "## Story-by-story status", "",
      "| US | Role | Title / requirement | Status | Key evidence | Gap |",
      "| --- | --- | --- | --- | --- | --- |"]
for row in S:
    title = row["original"][:110].replace("|", "/")
    md.append(f"| {row['us']} | {row['role']} | {title} | {row['status']} | {row['evidence'].split(';')[0]} | {row['gap'][:120].replace('|','/')} |")
md += ["", "Full implementation, endpoint, entity, test and acceptance mappings are in `USER_STORY_TRACEABILITY.xlsx`.",
       "Acceptance scenarios are in `../testing/ACCEPTANCE_TEST_CASES.xlsx`; usability tasks are in",
       "`../testing/USABILITY_RESULTS_TEMPLATE.xlsx` and `../testing/USABILITY_TEST_PROTOCOL.docx`."]
(OUT / "USER_STORY_AUDIT.md").write_text("\n".join(md), encoding="utf-8")
print("wrote", OUT / "USER_STORY_AUDIT.md")

# ---- gap analysis ----
gap = ["# EasyLang Gap Analysis", "",
       "Date: 2026-12-08. Baseline: `09a8c7f`. Priorities follow the delivery brief:",
       "P0 blocks mandatory functionality, security or data integrity; P1 is an incomplete mandatory story;",
       "P2 is a non-critical UI/quality issue; P3 is optional after submission.", "",
       "## P0", "",
       "No open P0 code defect was confirmed in the audited build. Authentication, CSRF, role isolation, private",
       "document storage and the cross-role review flow were exercised. Two P0 **submission** blockers remain",
       "outside code: no public working URL and no public mock-up repository (see `REMAINING_BLOCKERS.md`).", "",
       "## P1", "",
       "| ID | Story | Problem | Fix | Status |",
       "| --- | --- | --- | --- | --- |",
       "| P1-01 | US-34 | Manager reports showed the stored unit (for example words) while the Translator showed pages for the same activity. | Standardized the product on pages: V16 normalizes and locks `volume_unit`, the manager API and both forms no longer accept another unit, and both roles display pages. | FIXED and verified |",
       "| P1-02 | US-26 | Availability is derived from open assignments and planned dates, not a time-off calendar. | Product clarifies it as planning availability; UI text and documentation disclose the limitation. | ACCEPTED LIMITATION |",
       "| P1-03 | US-14/S4-B | Rework is tracked in pages and kept separate from first-time translation volume. | Product rule: rework has its own page count and is never merged into translated pages. | ACCEPTED DESIGN |",
       "", "## P2", "",
       "| ID | Area | Problem | Action |",
       "| --- | --- | --- | --- |",
       "| P2-01 | Chief Editor history | Closed reviews are readable by direct URL but there is no browsable closed-history screen. | Optional post-submission improvement. |",
       "| P2-02 | Notifications | In-app only; no email delivery. | Not required by the final stories. |",
       "| P2-03 | Manager progress | History is capped at 52 weekly points. | Adequate for the course project; document the cap. |",
       "| P2-04 | Demo data | Local demo portfolio seeds many projects/records. | Use the isolated E2E database for state-changing tests. |",
       "", "## P3", "",
       "- Object storage adapter and retention/orphan reconciliation for review files.",
       "- Editor-scoped database uniqueness guard and concurrency test for the one-responsible-project rule.",
       "- Export of reports and a closed-review archive.",
       "", "## Documentation / evidence gaps", "",
       "- Human usability results: PENDING HUMAN TESTING (protocols and templates are ready).",
       "- Public deployment: BLOCKED (owner must provide hosting/credentials).",
       "- Public mock-up repository: BLOCKED (owner must approve publication).",
       "- Video: prepared materials only; the team records the final video.", ""]
(OUT / "GAP_ANALYSIS.md").write_text("\n".join(gap), encoding="utf-8")
print("wrote", OUT / "GAP_ANALYSIS.md")
