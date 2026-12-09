# Technical Facts for the Video Team

These are verified facts from the audited build. Do not read a fact that is marked as a limitation as if it were
implemented.

## Architecture

- Layered modular monolith, one Spring Boot deployable. **Not** microservices.
- Browser → React 19/TypeScript SPA → Spring Security → REST controllers → services → JPA repositories →
  PostgreSQL 17.
- Private review files live outside the web root; the database stores metadata and SHA-256. The SPA never accesses
  PostgreSQL or the file root directly.
- Flyway V1–V16 create and evolve the schema. V16 normalizes the activity volume unit to `PAGES` and locks the check constraint.

## Security

- BCrypt strength 12 for passwords.
- JWT in an HttpOnly, SameSite=Lax cookie; the token is not stored in `localStorage`.
- CSRF double-submit cookie (`EASYLANG_XSRF_TOKEN`) required for state-changing requests.
- Server-side role matchers for `/api/v1/translator/**`, `/api/v1/chief-editor/**`,
  `/api/v1/project-manager/**`; client route guards are a second layer.
- Foreign review/document reads return 404/403 without leaking metadata.
- No public self-registration; accounts are provisioned by the manager/admin flow.

## Data model highlights

- `activity_translators` stores responsible/supporting assignments; V9 enforces one responsible translator per
  activity.
- `reviews` stores cycle number, open slot, kind, result, document hash, expected checking hours and correction
  pages. One open review per activity; prior cycles are immutable.
- `work_records` stores daily volume, optional hours and rework pages separately; `rework_review_id` ties rework to
  the correction.
- `weekly_estimates` stores Monday–Sunday remaining volume and a completed-volume snapshot; estimated total =
  snapshot + remaining. Legacy null snapshots are shown as unknown.
- `review_transfers` is an append-only audit of editor transfers.
- `work_record_edit_requests` stores a reason, one decision and `used_at` for a one-time edit.
- Notifications use a dedupe key; reading does not delete; soft delete retains history.

## Lifecycle

`DRAFT → ASSIGNED → IN_PROGRESS → FINISHED → UNDER_CHECKING → COMPLETED`.
`UNDER_CHECKING → CORRECTION_REQUIRED → UNDER_CHECKING` on correction/resubmission.
Weekly upload can happen while `IN_PROGRESS`; weekly approval closes the review but keeps the activity active.
Only final approval completes the activity.

## Numbers

- Backend: 122 tests, 116 passed, 0 failed/errors, 6 intentional PostgreSQL-profile skips.
- Frontend: 130 tests in 25 files, all passed.
- Lint: 0 errors, 5 existing fast-refresh warnings.
- Build: production Vite build passed; one chunk-size warning.
- PostgreSQL acceptance: 3/3 migration/concurrency tests passed in the isolated runner.
- Isolated Playwright: 2 desktop cross-role flows; see the final testing summary for the last run result.

## Known limitations (say them honestly)

- No public deployment; localhost is not a public URL.
- No public mock-up repository yet.
- Human usability results are pending.
- DOCX is download-only; in-app marks are PDF-only.
- Rework/correction pages are page-based even for words/characters/lines.
- Availability is derived from planned dates; it is not a time-off calendar.
- Closed Chief Editor reviews are readable by direct URL but not a browsable archive.
- No production load/availability SLA; no object storage or orphan reconciliation.

## Code anchors for screen recording

- `backend/src/main/java/com/easylang/activitymonitoring/config/SecurityConfig.java` — CSRF and role matchers.
- `.../security/JwtAuthenticationFilter.java` — HttpOnly cookie authentication.
- `.../service/TranslatorProgressService.java` — finish/submit/weekly/correction.
- `.../service/ChiefEditorReviewService.java` — one decision, correction pages, notification.
- `.../service/ReviewAnnotationService.java` — PDF marks and annotated PDF.
- `.../storage/DocumentUploadService.java` — PDF/DOCX validation.
- `.../service/ManagerProjectService.java` — project/activity/team/volume unit.
- `.../service/ProjectMonitoringService.java` — risk and performance thresholds.
- `frontend/src/pages/TranslatorActivityDetailPage.tsx` — translator workflow UI.
- `frontend/src/pages/ChiefEditorReviewDetailPage.tsx` + `PdfReviewViewer.tsx` — review workbench.
- `frontend/src/pages/ManagerProjectDetailPage.tsx` — activity create and volume unit.
