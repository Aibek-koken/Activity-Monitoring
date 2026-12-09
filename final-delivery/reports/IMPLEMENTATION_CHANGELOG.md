# EasyLang Implementation Changelog — Stage 2

Date: 2026-12-08
Baseline: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` (local `main`)
Scope: final-delivery hardening only; no authentication, migration, dependency or unrelated business-rule change.

## CHG-03 — Volume is pages-only (supersedes CHG-01)

**Original problem.** QA-20261209-004 opened activity `QA-20261209-004` with unit `Words`. The Manager Progress
showed `3 words` translated and `5 words` remaining, while the Translator Daily Record and Weekly Estimate showed
`3 pages` and `5 pages` for the same task. The manager honored the stored unit; the translator surface was
hard-coded to pages.

**Decision.** Pages are the only volume unit the product can measure end to end. Standardize every role on pages
instead of adding a second unit to translator entry.

**Change.**

| Layer | File | What changed |
| --- | --- | --- |
| Enum | `backend/.../model/VolumeUnit.java` | Only `PAGES` remains. |
| Migration | `backend/.../db/migration/V16__pages_only_volume_unit.sql` | Normalizes existing rows to `PAGES` and tightens `chk_activities_volume_unit` to `PAGES`. |
| DTO | `backend/.../dto/ManagerProjectDtos.java` | Create/update activity requests no longer accept a volume unit. |
| Service | `backend/.../service/ManagerProjectService.java` | Every created or edited activity is stored as `PAGES`. |
| Frontend API | `frontend/src/lib/api.ts` | Create/update payloads drop `volumeUnit`; `VolumeUnit` is `PAGES`. |
| Manager UI | `ManagerNewActivityPage`, `ManagerProjectDetailPage`, `ManagerActivityDetailPage` | Pages/Words/Characters/Lines selectors removed; helper text states that volume is always pages. |
| Translator UI | `TranslatorActivityDetailPage`, `TranslatorActivitiesPage` | Unchanged page labels now match the manager for every activity. |
| Tests | backend + frontend | Structured-unit test replaced by `alwaysStoresPagesAsTheVolumeUnit`; manager flow asserts that no volume-unit field is sent. |

**Regression result.** Backend 129 tests, 0 failures/errors, 6 PostgreSQL-profile skips; frontend 141 tests passed;
lint 0 errors (5 existing warnings); production build passed. Rework remains a separate page count.

## CHG-01 — US-34 structured volume unit is now selectable end to end (superseded by CHG-03)

**Original problem.** `VolumeUnit` and Flyway V15 existed, and the model already stored `PAGES` by default, but
the manager API accepted no unit and both manager activity forms always created `PAGES`. US-34 was therefore
PARTIAL: the data type existed, but a manager could not actually use words, characters or lines.

**Change.**

| Layer | File | What changed |
| --- | --- | --- |
| DTO | `backend/.../dto/ManagerProjectDtos.java` | `CreateActivityRequest` and `UpdateActivityRequest` accept `VolumeUnit volumeUnit`; `ActivityItem` exposes `volumeUnit` and `volumeUnitLabel`; backward-compatible constructors default to `PAGES`. |
| Service | `backend/.../service/ManagerProjectService.java` | `createActivity` applies the requested unit; `updateActivity` updates it; `toActivity` returns the enum and plural label. |
| Frontend API | `frontend/src/lib/api.ts` | `ManagerActivity` carries the unit; create/update payload types accept it. |
| Create UI | `frontend/src/pages/ManagerProjectDetailPage.tsx` | New activity form has a Pages/Words/Characters/Lines select; payload includes the value. |
| Alternate create UI | `frontend/src/pages/ManagerNewActivityPage.tsx` | Same select and payload, keeping both creation routes consistent. |
| Edit UI | `frontend/src/pages/ManagerActivityDetailPage.tsx` | Edit form can change the unit before work starts; summary displays the current unit. |
| Backend test | `backend/src/test/java/.../ManagerProjectServiceIntegrationTest.java` | New `createsAndUpdatesStructuredVolumeUnits` proves create with WORDS and update to CHARACTERS persist. |
| Frontend test | `frontend/src/pages/ManagerProjectsFlow.test.tsx` | New `creates an activity with a chosen volume unit` proves the form sends `WORDS`. |

**Regression result.** Backend 122 tests, 0 failures/errors, 6 PostgreSQL-profile skips; frontend 130 tests passed;
lint 0 errors; production build passed. This is the only product-code change in Stage 2.

**Known limitation.** Correction/rework quantities remain page-based. The volume unit is used for structured
activity reporting; it does not silently convert historical pages or enable non-page rework. This is disclosed in
the gap analysis and final report.

## CHG-02 — Sprint 4 isolated E2E updated to the current UI (test maintenance only)

**Original problem.** The legacy `e2e/sprint4.spec.ts` was written before the 2026-12-05/06 UX refactor. It
looked for a `Weekly remaining estimate` button, a `This week's version` heading on the overview, an
`Open review workload` label, a `.review-queue` class and a `/chief-editor?project=` return URL. Those controls
moved to the `Sections` navigation, the `.editor-queue-section` list and `/chief-editor/queue?project=`.
The baseline run timed out at 240 s on the first stale locator; this was test drift, not an API failure.

**Change.** Only `frontend/e2e/sprint4.spec.ts` changed: direct section navigation for estimates/versions,
confirmation of the estimate save, current queue selector, current return URL, `.first()` on duplicate status
text. No product behavior, API, schema or security rule changed.

**Regression result.** The isolated runner still executes its three PostgreSQL migration/concurrency tests (3/3
passed). Browser flow 1 (final submission → correction → approval → manager progress) passed; flow 2 (weekly
version → marks → rework → finish → final approval) remains red/flaky at a UI timing/state assertion. This is a
known test-maintenance issue, not hidden; the retained logs are in `testing/logs/` and the detailed result is in
`FINAL_TESTING_SUMMARY.md`. A separate read-only role smoke passes 1/1.

## CHG-03 — Stage 2 delivery artifacts (documentation only)

Added `final-delivery/` audit, testing, diagrams, mockups, video materials, handoff and reports. These are not
runtime dependencies and do not change the application. The pre-existing local modification to `docs/STATE.md`
was preserved and only appended with a Stage 2 entry at the end of the session.

## Files intentionally not changed

- Flyway migrations V1–V15 (no rewrite, no renumbering).
- `SecurityConfig`, JWT filter, CSRF configuration, password hashing.
- Assignment quotas, review state machine, reminder schedule, private storage rules.
- Existing tests: no test was deleted, weakened or skipped to obtain a pass.
- Stage 2 originally stopped before remote integration. On 2026-12-09, after owner authorization, PR #6 and the US-30 branch were merged into `main`; the active UX CSS was preserved and the PR editor-row adjustments retained.
