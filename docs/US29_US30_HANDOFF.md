# Sprint 6 — US-29 and US-30 technical handoff

**Delivery date:** 2026-12-02  
**Owner:** Arlan Akylbekov  
**Branch:** `feature/arlan-us29-us30`  
**Tested code:** `55624e40698364bb8bf24b7cefc51b7d5f6514a1` (frontend unchanged since `a82e787`)  
**Baseline:** `5528c0bffbf04461f6763bdc80198dd77a96caa8`  
**Status:** Implemented, branch regression passed, ready for team integration review. Not merged.

## 1. Scope

| Current Sprint 6 story | Earlier handoff identifier | Deliverable |
| --- | --- | --- |
| US-29 — Assign Additional Chief Editor (5 SP) | US-31, case C | Workload visibility, additional editor assignment, open review transfer and audit history |
| US-30 — View Activity Progress (5 SP) | US-32, case D | Read-only activity reporting with actual recorded hours, translation volume, latest remaining estimate and separate rework |

The current spreadsheet identifiers take precedence over the historical identifiers in [SPRINT_5_TEAM_HANDOFF.md](SPRINT_5_TEAM_HANDOFF.md). This delivery does not implement project creation, translator availability planning, estimated total effort, risk indicators, or quality/error productivity metrics.

## 2. Architecture

The implementation extends the existing Spring Boot / Java 17 backend, PostgreSQL schema, and React / TypeScript frontend. It reuses the application's cookie-based JWT authentication, CSRF mechanism, role-protected workspace, existing entities and visual tokens. No dependencies were added.

```mermaid
flowchart LR
    PM[Project Manager] --> UI[Chief Editors / Activity Progress]
    UI --> API[Authenticated manager API]
    API --> E[ManagerEditorService]
    API --> P[ManagerProgressService]
    E --> A[Existing assignment and workload services]
    E --> R[Activity and Review locks]
    R --> T[Review transfer audit]
    P --> Q[ManagerProgressRepository]
    Q --> W[Work records and weekly estimates]
    A --> DB[(PostgreSQL)]
    T --> DB
    W --> DB
```

### Implementation map

| Layer | US-29 | US-30 |
| --- | --- | --- |
| HTTP | ManagerEditorController | ManagerProgressController |
| DTO | ManagerEditorDtos | ManagerProgressDtos |
| Service | ManagerEditorService | ManagerProgressService |
| Persistence | Existing assignment/review repositories; ReviewTransferRepository | ManagerProgressRepository |
| Domain / schema | Review.reassignChiefEditor; ReviewTransfer; V13 migration | Existing Activity, WorkRecord and WeeklyEstimate |
| Client | managerEditorApi; types/manager-editor.ts | managerProgressApi; types/manager-progress.ts |
| UI | ProjectManagerEditorsPage.tsx | ProjectManagerProgressPage.tsx |
| Tests | ManagerEditorIntegrationTest; ProjectManagerEditorsPage.test.tsx | ManagerProgressIntegrationTest; ProjectManagerProgressPage.test.tsx |

Backend paths are relative to `backend/src/main/java/com/easylang/activitymonitoring/`, except migration and test files. Frontend paths are relative to `frontend/src/`. Shared navigation changes are isolated to the manager pages and App.tsx.

## 3. US-29 — additional Chief Editor

### User workflow

1. Sign in as Project Manager and open **Chief Editors** at `/project-manager/chief-editors`.
2. Select an owned project. The assigned responsible editor and existing assistants remain visible.
3. Inspect candidates from other projects, including their open review count, known checking hours, missing estimates and weekly availability.
4. Select a candidate with confirmed spare capacity. Confirm **Assign editor**.
5. Select an open review and an assigned additional editor. Confirm **Transfer**.
6. The review owner changes; the original responsible editor assignment and existing review data remain intact.

The page handles loading, empty, error, retry and confirmation states. Candidates already assigned to the selected project are excluded. The candidate selection deliberately rejects unknown capacity.

### Capacity rules

The existing ChiefEditorDashboardService supplies workload across projects. Capacity is a forecast, not a booking.

| Status | Rule |
| --- | --- |
| UNKNOWN | No weekly availability / remaining-hours value, or positive known spare hours with an incomplete forecast |
| OVERLOADED | Known remaining hours are negative |
| FULL | Known remaining hours are zero |
| AVAILABLE | Known remaining hours are positive and the forecast is complete |

Known checking hours are the sum of estimates for open reviews. Reviews without estimates are counted independently. Zero known hours does not establish that an unestimated queue is empty. Assignment requires AVAILABLE, an active Chief Editor already assigned to another project, an existing responsible editor and no duplicate membership. The existing ChiefEditorAssignmentService performs the assisting assignment with responsible=false.

The manager can transfer an open review to an active assigned assistant, even when the review's estimate is unknown. Transfers do not reserve capacity or guarantee the recipient will remain AVAILABLE.

### Transfer transaction

```mermaid
sequenceDiagram
    participant M as Manager
    participant S as ManagerEditorService
    participant D as Database
    M->>S: Transfer review with expected current editor ID
    S->>D: Validate project ownership and locate activity
    S->>D: Lock Activity, then Review
    S->>S: Validate open state, expected owner and assisting assignment
    S->>D: Update existing review owner
    S->>D: Insert review_transfers audit row
    D-->>S: Commit transaction
    S-->>M: Transfer result
```

Final reviews are transferable while open and the activity is UNDER_CHECKING; weekly reviews while open and the activity is ASSIGNED or IN_PROGRESS. Closed reviews are immutable through this workflow. The activity-before-review lock ordering matches existing review-decision and annotation services. The expected owner ID prevents stale requests from silently replacing a subsequent assignment. Existing review access follows the current owner; the former owner cannot continue using the transferred review as their own. The same Review row is retained, including its document, annotations and checking estimate.

### Database migration

`backend/src/main/resources/db/migration/V13__create_review_transfers.sql` adds:

| Column | Meaning |
| --- | --- |
| id | Generated primary key |
| review_id | Transferred review |
| manager_id | Manager who performed transfer |
| previous_editor_id | Previous owner |
| new_editor_id | New owner |
| transferred_at | Transfer timestamp |

Foreign keys reference reviews and app_users. A check rejects identical previous and new editor IDs. The review/id index supports chronological lookup. Audit records are written in the same transaction as owner changes. There is no public audit-history endpoint or audit-history screen in this delivery.

## 4. US-30 — Activity Progress

### User workflow

Open **Activity Progress** at `/project-manager/progress`. Filter by owned project, status, or search by activity number/name/project. Select an activity and inspect the four metric cards, reporting counts, dates and estimate week. Refresh activities or the selected activity when necessary. This is a read-only page. Activities without current translator assignments remain accessible to the owning manager.

### Data semantics

| Display | Source / rule |
| --- | --- |
| Worked hours | SUM of non-null work_records.work_hours across the activity |
| Translated volume | SUM of work_records.translated_volume across all historical reporting translators |
| Rework volume | SUM of work_records.rework_pages, shown independently |
| Remaining volume | Latest weekly_estimates.remaining_text_volume |
| Latest estimate | Ordered by week_start_date descending, updated_at descending, id descending |
| Daily records | COUNT of work records |
| Records with hours | COUNT of non-null hour values |
| Records without hours | Daily records minus records with hours |
| Reporting translators | COUNT DISTINCT of work-record translator IDs |
| Last daily record | MAX record_date |
| Activity status | Existing Activity.status |

The aggregate query does not join current translator assignments: work already performed remains in the totals after a translator is replaced. If all hours are missing, worked hours is unknown; if some are missing, the known sum is labelled partial. An actual zero is not unknown. Empty record aggregates and missing estimates are unknown. The API may omit null-valued properties because the application uses Jackson non_null inclusion; the client accepts missing/null values and decimal strings.

The latest weekly estimate is a historical report, not a live balance; it is not reduced automatically by subsequent daily records. Reported translated pages do not establish unique text coverage, because the current model does not identify translated fragments. Do not infer a completion percentage or a total scope from these values. No extra database table or migration is required for US-30.

## 5. API reference

All paths below are relative to `/api/v1/project-manager`. All requests require an authenticated Project Manager. POST requests require the application's CSRF cookie/header pair.

| Method | Path | Success | Response |
| --- | --- | --- | --- |
| GET | /chief-editors/projects | 200 | projects[]: projectId, projectName |
| GET | /chief-editors/workload | 200 | editors[] |
| GET | /projects/{projectId}/additional-editors | 200 | projectId, projectName, assignedEditors[], candidates[] |
| POST | /projects/{projectId}/additional-editors | 201 | editor, responsible |
| GET | /projects/{projectId}/reviews/open | 200 | reviews[] |
| POST | /projects/{projectId}/reviews/{reviewId}/reassign-editor | 200 | reviewId, previousEditorId, editorId, managerId, transferredAt |
| GET | /activities | 200 | activities[] |
| GET | /activities/{activityId}/progress | 200 | ActivityProgressResponse |

Editor workload is intentionally cross-project, as availability cannot be assessed from one project alone. The project-level lists and activity details are scoped to owned projects.

Assign request:

```json
{"editorId": 12}
```

Transfer request:

```json
{"editorId": 12, "expectedCurrentEditorId": 7}
```

IDs are illustrative. The editor must be a valid active user and, for transfer, an assigned assistant.

Example progress response (illustrative values, not production data):

```json
{
  "activity": {
    "activityId": 30,
    "activityNumber": "EL-EXAMPLE",
    "activityName": "Main translation",
    "projectId": 10,
    "projectName": "Example project",
    "status": "IN_PROGRESS",
    "createdDate": "2026-11-01"
  },
  "workedHours": 5.25,
  "translatedVolume": 14.75,
  "reworkVolume": 2.50,
  "workRecordCount": 3,
  "knownHoursRecordCount": 2,
  "missingHoursRecordCount": 1,
  "reportingTranslatorCount": 2,
  "lastRecordDate": "2026-11-30",
  "latestEstimate": {
    "remainingVolume": 24.50,
    "weekStartDate": "2026-11-30",
    "updatedAt": "2026-11-30T09:00:00Z"
  }
}
```

Expected errors include 400 for invalid IDs/payloads, 401 for missing authentication, 403 for wrong roles or missing CSRF, 404 for inaccessible project/activity/review, and 409 for conflicts (duplicate assignment, unavailable capacity, stale or closed review, invalid transfer target).

## 6. Local startup and verification

Use Java 17, Maven, Node/npm, Docker Compose and the existing repository. Run commands from the repository root unless noted. Use a dedicated disposable demo database so a higher Flyway version is not applied ahead of teammates' migrations in a shared persistent database.

```bash
git switch feature/arlan-us29-us30
git pull --ff-only origin feature/arlan-us29-us30
docker compose up -d --wait
# Create a dedicated demo database once if it does not exist.
docker exec easylang-postgres psql -U easylang -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='easylang_us29'"
# Only if the preceding command returns no row:
docker exec easylang-postgres createdb -U easylang easylang_us29
```

Backend terminal (set JAVA_HOME to your installed Java 17 where needed):

```bash
cd backend
export DB_URL=jdbc:postgresql://localhost:55432/easylang_us29
export DOCUMENT_STORAGE_ROOT=./data/us29-review-documents
export ALLOWED_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
mvn spring-boot:run
```

For Codespaces, set ALLOWED_ORIGINS to include the actual HTTPS frontend origin and https://localhost:5173 before starting Spring Boot. Keep forwarded development ports private. Frontend terminal:

```bash
cd frontend
npm ci
npm run dev -- --host 0.0.0.0
```

Use existing demo accounts from the project README only in a local/demo environment. Navigate to the manager routes above. Verify backend health at `http://localhost:8080/actuator/health`. See [US29_US30_TEST_REPORT.md](US29_US30_TEST_REPORT.md) for regression commands and evidence.

## 7. Integration and rollback

- The tested branch is based on main at 5528c0b. The documentation commit changes no runtime code. Do not merge main independently; the integrator reviews all Sprint 6 branches together.
- Coordinate shared App.tsx, lib/api.ts, manager navigation, styles.css and STATE.md with the other contributors. Preserve each team's routes and exports. Check for duplicate API path mappings and DTO/class names.
- The updated 2026-11-26 handoff reserves A=V10, B=V11, D=V12, C=V13. Check actual migration files/history in all branches before merging. Test a fresh combined database and an upgrade from the integrated V9 baseline. Never rename or edit a migration already applied to a persistent database simply to resolve a merge conflict.
- V13 is the only schema migration introduced by this branch. Lower-numbered migrations may not apply automatically to a database that has already reached V13. Coordinate the migration order rather than enabling out-of-order migration blindly.
- Re-run the full backend/ frontend suites after integration. Confirm both manager pages, assignment/transfer, translator history and authorization on the combined application.
- A code-only rollback can revert the relevant commits on the feature/integration branch. If V13 is already applied, database rollback requires an explicit compatible recovery/forward-migration plan and backup; do not delete audit history or manually edit Flyway history. Retain the original branch for review.

## 8. Remaining review items

The branch passed the full available regression suite; this is not a full security certification. New manager-specific integration tests use H2, while six existing regression tests ran against PostgreSQL 17.12. Dedicated manager-specific PostgreSQL locking/race tests and an independently evidenced browser session as the receiving editor are recommended before production release. Review the cross-project workload visibility policy with the product owner. The progress list is unpaginated and editor workload lookups are per editor; evaluate scale if production data grows. Transfer capacity is not reserved. The demonstration seeder may assign Sofia as responsible for multiple projects; this does not change the normal assignment service rule.

See the [QA report](US29_US30_TEST_REPORT.md) for the distinction between automated verification, user-confirmed browser checks and remaining integration gates.
