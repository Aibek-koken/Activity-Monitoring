# EasyLang Unit Test Report

Date: 2026-12-08
Tested commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 change (working tree)
Environment: Java 17.0.17, Maven 3.9.11, Spring Boot 3.5.6, H2 2.3, Node 22.22.0, Vitest 3.2.4, jsdom 27.

## 1. Result summary

| Suite | Tests | Passed | Failed | Errors | Skipped | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Backend (baseline, before Stage 2) | 121 | 115 | 0 | 0 | 6 | PASS |
| Backend (final, after US-34 fix) | 122 | 116 | 0 | 0 | 6 | PASS |
| Frontend (baseline) | 129 | 129 | 0 | 0 | 0 | PASS |
| Frontend (final, after US-34 fix) | 130 | 130 | 0 | 0 | 0 | PASS |

The six backend skips are the PostgreSQL-profile tests (`TranslatorActivityPostgresIntegrationTest`,
`ReviewCycleConcurrencyTest`, `TranslatorSprint3PostgresConcurrencyTest` and the PostgreSQL cases) that require
`POSTGRES_INTEGRATION_TESTS=true` and a real PostgreSQL database. They are not failures. The isolated Sprint 4
runner executes its three PostgreSQL migration/concurrency acceptance tests separately.

Logs: `logs/backend-baseline-2026-12-08.txt`, `logs/backend-final-2026-12-08.txt`,
`logs/frontend-unit-baseline-2026-12-08.txt`, `logs/frontend-unit-final-2026-12-08.txt`.

## 2. What the unit tests cover

### Backend

| Area | Representative test classes / methods | Stories |
| --- | --- | --- |
| Authentication, cookie, CSRF | `AuthControllerIntegrationTest` (`validLoginReturnsUserAndSetsHttpOnlyCookie`, `invalidCredentialsAreRejectedWithGenericMessage`, `shortPasswordIsRejectedBeforeAuthentication`) | US-01, US-02 |
| Role isolation and ownership | `TranslatorActivityControllerIntegrationTest` (`rejectsWrongRoleAtHttpBoundary`, `translatorCannotViewUnassignedActivityDetails`, `projectManagerCannotListTranslatorActivities`) | US-02, US-03, US-04, US-15 |
| Daily records and progress | `TranslatorActivityControllerIntegrationTest` (`translatorCanCreateDailyWorkRecordAndProgressUpdates`, `duplicateDailyWorkRecordIsRejected`, `futureDailyWorkRecordDateIsRejected`) | US-06, US-07 |
| Estimates/Finish/Submit | `TranslatorProgressServiceTest` (`finishAndSubmitRequireCurrentZeroAndCreateOneReview`, `yearBoundaryUsesMondayInAlmatyAndPersistsOneCurrentEstimate`, `assistantAndUnassignedTranslatorCannotFinishOrSubmit`) | US-09, US-11, US-12 |
| Review workflow | `ChiefEditorReviewControllerIntegrationTest` (`openReviewCanBeScheduledAndClosedOnlyOnce`, `expectedTimeAndCorrectionDecisionAreValidatedBeforeMutation`, `reviewHistoryIsHiddenFromAssistantsAndUnassignedTranslators`) | US-13, US-16, US-17, US-18, US-23 |
| Corrections/rework | `TranslatorProgressServiceTest` (`reworkPagesReduceOnlyTheOutstandingCorrection`, `correctionResubmissionCreatesNextImmutableReviewCycle`) | US-14, S4-A, S4-B |
| Reminders and notification history | `ReminderServiceIntegrationTest` (`cutoffsAndRepeatedRunsProduceOneRelevantReminderPerRequirement`, `satisfyingDailyAndWeeklyRequirementsHidesReminders`); `NotificationHistoryService` tests | US-08, US-10, S4-E |
| Record edit approval | `WorkRecordEditService` tests, `editDailyWorkRecordWithoutCsrfIsRejected` | US-07, S4-C, S4-D |
| Manager projects/activities | `ManagerProjectServiceIntegrationTest` (`createsProjectAndDraftThenAssignsOneResponsibleTranslator`, `protectsOwnershipAndRejectsInvalidDatesAndDuplicateNumbers`, `createsAndUpdatesStructuredVolumeUnits`) | US-24, US-25, US-34 |
| Staffing/replacement | `ProjectManagerServiceIntegrationTest` (`replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments`, `rejectsReplacementWhoAlreadyHasActiveWork`, `limitsActiveResponsibleAssignmentsToFive`) | US-26, US-27, US-28 |
| Additional editors/transfer | `ManagerEditorIntegrationTest` (`assignsAdditionalEditorWithoutChangingEitherResponsibleAssignment`, `transfersOpenReviewAndPreservesAuditAndEditorRights`) | US-29 |
| Progress/estimated total | `ManagerProgressIntegrationTest` (historical records, latest estimate, unknown vs zero, `ignoresLegacyEstimatesWithoutCompletedVolumeSnapshot`) | US-30, US-31 |
| Monitoring/performance | `ProjectMonitoringServiceIntegrationTest` (`flagsRisingEstimatesLowProgressAndMissingWork...`, `identifiesTranslatorsWithManyMistakesAndSlowPace`, `doesNotComparePaceAcrossDifferentVolumeUnits`) | US-32, US-33 |
| Storage security | `DocumentUploadServiceTest`, `PrivateDocumentStorageServiceTest` (malformed/forged files, macro DOCX, path traversal, rollback compensation) | US-12, US-13, US-17 |
| Migrations/concurrency | `V5MigrationTest`, `Sprint4PostgresAcceptanceTest`, `ReviewCycleConcurrencyTest` | US-12, US-17, S4-A |

### Frontend

25 Vitest files / 130 tests cover:

- Authentication role mapping and protected navigation (`roles.test.ts`, `navigation.test.tsx`).
- Translator list/detail: empty/populated/error states, search, URL filters, daily record confirmation, weekly
  estimate history, correction feedback, review history, rework accounting, final receipt.
- Chief Editor: project monitor, queue filters/labels, review form validation, expected time, decision
  confirmation, workload comparison, closed review read-only state.
- Project Manager: project/activity creation, draft/team assignment, edit activity, staffing views
  (Assignments/Availability/People), replacement dialog, editor transfer confirmation, edit requests, progress,
  monitoring, performance and volume-unit selection.
- Shared formatting: decimal hours, pages, dates in Asia/Almaty, unknown vs zero, mixed units, API error/CSRF
  retry behavior.

## 3. New tests added in Stage 2

| Test | File | Purpose |
| --- | --- | --- |
| `createsAndUpdatesStructuredVolumeUnits` | `backend/src/test/java/.../ManagerProjectServiceIntegrationTest.java` | Proves US-34 create/update persists WORDS and CHARACTERS and exposes the label. |
| `creates an activity with a chosen volume unit` | `frontend/src/pages/ManagerProjectsFlow.test.tsx` | Proves the manager form sends `volumeUnit: 'WORDS'` and displays the selectable unit. |

## 4. Analysis and readiness

The unit layer is strong for authorization, validation, lifecycle and data-integrity rules. The only Stage 2
product gap found by the audit was the missing US-34 UI/API selection; the new tests close it. No test was
deleted, weakened or skipped to obtain a pass. The six PostgreSQL skips are environment-gated and are covered by
the isolated acceptance run when PostgreSQL is available. Unit readiness: **READY**, with the documented
limitations in `../reports/REMAINING_BLOCKERS.md`.
