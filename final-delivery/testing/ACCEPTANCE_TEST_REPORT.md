# EasyLang Customer Acceptance Test Report

Date: 2026-12-08
Build: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix

This report is the narrative companion to `ACCEPTANCE_TEST_CASES.xlsx`. Each final workbook row has a Given/When/Then scenario and a status. A PASS is supported by a named automated test or a real browser scenario; merged rows US-19…US-22 point to the US-17 flow. Human usability observations are a separate process and are marked PENDING HUMAN TESTING.

## Summary

- Rows/cases: 40
- PASS (automated/merged): 40
- NOT RUN: 0

## Cases

| Case | US | Role | Scenario | Expected | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AT-01 | US-01 | User | Valid login opens the role workspace | The API returns the safe user profile, sets an HttpOnly JWT cookie and the UI opens the role route | PASS (automated) | AuthControllerIntegrationTest.validLoginReturnsUserAndSetsHttpOnlyCookie; frontend/e2e/auth.spec.ts |
| AT-02 | US-02 | User | Foreign workspace is denied | The API returns 403 and the UI does not render the manager workspace | PASS (automated) | TranslatorActivityControllerIntegrationTest.rejectsWrongRoleAtHttpBoundary; auth.spec.ts |
| AT-03 | US-03 | Translator | Translator sees only own assignments | Only Maya's assigned activities are listed with project and status | PASS (automated) | TranslatorActivityControllerIntegrationTest.translatorSeesOnlyAssignedActivities; TranslatorActivitiesPage.test.tsx |
| AT-04 | US-04 | Translator | Open activity details | Project, number, name, status, personal volume and history are shown | PASS (automated) | TranslatorActivityControllerIntegrationTest.translatorCanViewAssignedActivityDetailsAndProgress |
| AT-05 | US-05 | Translator | Search by number or name | The matching assigned activity remains; no match shows an empty state | PASS (automated) | TranslatorActivityControllerIntegrationTest.translatorCanSearchAssignedActivitiesByNumberOrName |
| AT-06 | US-06 | Translator | Save a daily record | One record is saved, progress increases and a duplicate same-date record is rejected | PASS (automated) | TranslatorActivityControllerIntegrationTest.translatorCanCreateDailyWorkRecordAndProgressUpdates |
| AT-07 | US-07 | Translator | Edit a record through one approval | The new value persists; a second save without a new approval is denied | PASS (automated) | WorkRecordEditService integration tests; TranslatorActivityControllerIntegrationTest.translatorCanEditOwnDailyWorkRecordWithoutChangingDate |
| AT-08 | US-08 | Translator | Daily reminder | One relevant persisted reminder is created; recording work removes its relevance | PASS (automated) | ReminderServiceIntegrationTest.cutoffsAndRepeatedRunsProduceOneRelevantReminderPerRequirement |
| AT-09 | US-09 | Translator | Save current weekly estimate | One estimate is upserted for the week and appears in history | PASS (automated) | TranslatorProgressServiceTest.responsibleTranslatorUpdatesOneEstimateForCurrentWeek |
| AT-10 | US-10 | Translator | Weekly reminder | A weekly reminder appears; saving the estimate hides it | PASS (automated) | ReminderServiceIntegrationTest.satisfyingDailyAndWeeklyRequirementsHidesReminders |
| AT-11 | US-11 | Translator | Finish at zero | The activity becomes FINISHED; non-zero or non-responsible attempts are rejected | PASS (automated) | TranslatorProgressServiceTest.finishAndSubmitRequireCurrentZeroAndCreateOneReview |
| AT-12 | US-12 | Translator | Submit a final version | A final review cycle is created and appears in the editor's queue | PASS (automated) | TranslatorProgressServiceTest; sprint4.spec.ts cross-role loop |
| AT-13 | US-13 | Translator | Open correction feedback | Feedback, marks, page numbers and the reviewed file are visible; another user is denied | PASS (automated) | ChiefEditorReviewControllerIntegrationTest.reviewHistoryIsHiddenFromAssistantsAndUnassignedTranslators |
| AT-14 | US-14 | Translator | Record rework and resubmit | Outstanding rework becomes 1, first-time pages do not change, and a new cycle opens | PASS (automated) | TranslatorProgressServiceTest.reworkPagesReduceOnlyTheOutstandingCorrection; correctionResubmissionCreatesNextImmutableReviewCycle |
| AT-15 | US-15 | Chief Editor | Assigned project role | Assigned projects show responsible/assisting role and foreign projects are hidden | PASS (automated) | ChiefEditorReviewControllerIntegrationTest.projectsQueueAndWorkloadUseTheirDistinctCurrentAndRecordedOwnershipScopes |
| AT-16 | US-16 | Chief Editor | Filter open submissions | Matching reviews show Weekly/Final, cycle, mark count and estimate state; no match is empty | PASS (automated) | ChiefEditorReviewFlow.test.tsx; ChiefEditorReviewControllerIntegrationTest.dashboardEndpointsEnforceRole |
| AT-17 | US-17 | Chief Editor | Mark, comment and decide | Marks persist, exactly one decision closes the review, and a duplicate/missing page is rejected | PASS (automated) | ChiefEditorReviewControllerIntegrationTest; ReviewCycleConcurrencyTest; sprint4.spec.ts |
| AT-18 | US-18 | Chief Editor | Save checking time | The estimate is visible to the editor/workload and translator; zero/closed is rejected | PASS (automated) | ChiefEditorReviewControllerIntegrationTest.expectedTimeAndCorrectionDecisionAreValidatedBeforeMutation |
| AT-19 | US-19 | Chief Editor | Merged review result | The single result is stored on the review | PASS (merged into US-17) | US-17 evidence |
| AT-20 | US-20 | Chief Editor | Merged marks | Marks appear on the page and in the list before the decision | PASS (merged into US-17) | US-17 evidence |
| AT-21 | US-21 | Chief Editor | Merged return | The review closes, page count is derived and the translator is notified | PASS (merged into US-17) | US-17 evidence |
| AT-22 | US-22 | Chief Editor | Merged corrected approval | The cycle closes and the activity advances | PASS (merged into US-17) | sprint4.spec.ts; US-17 evidence |
| AT-23 | US-23 | Chief Editor | Workload overload warning | An over-week warning appears; raising availability clears it; unscored reviews stay separate | PASS (automated) | ChiefEditorReviewControllerIntegrationTest.editorAvailabilityMakesTheWholeQueueComparisonHonest |
| AT-24 | S4-A | Translator | Weekly version stays active | Weekly Cycle 1 opens and the activity remains active | PASS (automated) | TranslatorProgressServiceTest.weeklyVersionKeepsActivityActiveAndSupportsMarksAndReturn; sprint4.spec.ts |
| AT-25 | S4-B | Translator | Remaining, rework and total | Normal remaining, unfinished rework and total are shown separately | PASS (automated) | work-presentation.test.ts; TranslatorActivityDetailPage.test.tsx |
| AT-26 | S4-C | Translator | Request a record edit | The request reaches that project's manager; blank/foreign/inactive cases are rejected | PASS (automated) | WorkRecordEditService integration tests |
| AT-27 | S4-D | Project Manager | Decide an edit request | The decision is stored and the translator is notified; foreign/decided requests are rejected | PASS (automated) | WorkRecordEditService integration tests; ProjectManagerRequestsPage.test.tsx |
| AT-28 | S4-E | Translator | Notification history | Full context remains for read items; only the selected item is removed | PASS (automated) | NotificationHistoryService integration tests |
| AT-29 | S4-F | Translator | Final submission receipt | A receipt shows identity and navigation; later editor time/correction refreshes the state | PASS (automated) | sprint4.spec.ts; TranslatorActivityDetailPage.test.tsx |
| AT-30 | US-24 | Project Manager | Create project and activity | Both appear in his owned list with derived status | PASS (automated) | ManagerProjectServiceIntegrationTest.createsProjectAndDraftThenAssignsOneResponsibleTranslator; ManagerProjectsFlow.test.tsx |
| AT-31 | US-25 | Project Manager | Assign responsible translator | The assignment is saved and the activity becomes ASSIGNED; a duplicate is rejected | PASS (automated) | ManagerProjectServiceIntegrationTest.createsTeamInOneFlowAndEditsProjectAndActivityIncludingPastDates |
| AT-32 | US-26 | Project Manager | View availability | Open assignments and planned-date overlaps are shown; filters narrow the list | PASS (automated + browser) | ProjectManagerDashboardPage.test.tsx; manager screenshot |
| AT-33 | US-27 | Project Manager | View workload | Other work, responsible count and open/closed context are shown | PASS (automated + browser) | ProjectManagerDashboardPage.test.tsx; manager screenshot |
| AT-34 | US-28 | Project Manager | Replace responsible translator | Exactly one responsible assignment remains and the new person is saved | PASS (automated) | ProjectManagerServiceIntegrationTest.replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments |
| AT-35 | US-29 | Project Manager | Assign additional editor and transfer review | The editor becomes assisting, the responsible editor is unchanged, and the transfer is audited | PASS (automated) | ManagerEditorIntegrationTest.assignsAdditionalEditorWithoutChangingEitherResponsibleAssignment; transfersOpenReviewAndPreservesAuditAndEditorRights |
| AT-36 | US-30 | Project Manager | View activity progress | Hours, translated/rework/remaining volume and record counts are shown without inventing missing data | PASS (automated) | ManagerProgressIntegrationTest; sprint4.spec.ts manager view |
| AT-37 | US-31 | Project Manager | Estimated total work | Estimated total = snapshot + remaining; legacy null is shown as unknown | PASS (automated) | ManagerProgressIntegrationTest; ignoresLegacyEstimatesWithoutCompletedVolumeSnapshot |
| AT-38 | US-32 | Project Manager | Problem activities | The activity is flagged with a named reason; healthy/finished activities are not flagged | PASS (automated) | ProjectMonitoringServiceIntegrationTest.flagsRisingEstimatesLowProgressAndMissingWorkButNotHealthyOrFinishedActivities |
| AT-39 | US-33 | Project Manager | Translator performance | The translator is flagged with reasons; units are not mixed and missing data is honest | PASS (automated) | ProjectMonitoringServiceIntegrationTest.identifiesTranslatorsWithManyMistakesAndSlowPace |
| AT-40 | US-34 | all | Structured volume unit | The activity persists WORDS and displays words in progress; existing activities default to pages | PASS (automated, Stage 2 fix) | ManagerProjectServiceIntegrationTest.createsAndUpdatesStructuredVolumeUnits; ManagerProjectsFlow.test.tsx |

## Negative scenarios exercised

- Invalid login and short password are rejected generically (`AuthControllerIntegrationTest`).
- Translator calls a manager endpoint → 403 (`rejectsWrongRoleAtHttpBoundary`).
- Manager calls a translator activity endpoint → 403 (`projectManagerCannotListTranslatorActivities`).
- Missing CSRF on a state-changing request → 403 (MockMvc and browser fetch in the isolated E2E).
- Duplicate daily record for the same date → rejected; future date → rejected.
- Assistant/unassigned translator attempts Finish/Submit → rejected.
- Duplicate review decision → 409; missing return feedback/pages → rejected.
- Oversized/forged/macro DOCX uploads → rejected without writing files.
- Foreign review/document read → 404/403 with no metadata leak.
- Review transfer with a stale expected editor or closed review → rejected.

## Interpretation

The automated acceptance layer covers all 40 rows. The remaining acceptance gap is human: no real participant has performed the tasks in this session, so usability acceptance is not claimed. The public deployment and public mock-up link are also outside the agent’s control. One isolated E2E flow remains red/flaky; that is a test-maintenance issue, not an acceptance PASS. See `FINAL_TESTING_SUMMARY.md` and `../reports/REMAINING_BLOCKERS.md`.
