# EasyLang Final Delivery Report

Date: 2026-12-08
Repository: https://github.com/Aibek-koken/Activity-Monitoring
Baseline commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76`
Stage 2 snapshot: local `main` + Stage 2 fixes; integration authorized 2026-12-09

## Integration update — 2026-12-09

After owner authorization, Stage 2 was committed and merged with the two commits on `origin/main` and the previously unmerged `origin/us30/activity-progress` branch, then pushed to `origin/main` at merge commit `d43af22`. The PR’s large CSS deletion was resolved by retaining the working UX stylesheet, while keeping its editor-row sizing adjustments. The Activity monitoring list follows the US-30 risk-first and URL-filtered design; the activity detail remains available through its linked route. The merged tree passed backend Maven tests (130 discovered, 124 passed, 6 PostgreSQL-profile skips), frontend tests (140/140), lint (0 errors, 5 existing warnings), and a production build. Full isolated browser E2E was not rerun. This dated update supersedes the earlier “not merged” snapshot notes below. The documentation PDF and screenshots remain review artifacts from before this integration and need a fresh visual/content pass before submission.

## 1. What existed before Stage 2

Sprints 1–4 were implemented locally: cookie JWT authentication with CSRF, role-based workspaces, assigned
activities, daily work records, weekly estimates, reminders, Finish, weekly/final submission, an in-app PDF review
workbench with linked marks, correction pages/rework, immutable review cycles, and Chief Editor
availability/workload. Sprint 5–6 increments added manager projects/activities, staffing/replacement, additional
editors/review transfer, activity progress, estimated total work, risk/performance monitoring and structured
volume-unit metadata.

Historical verification in `docs/STATE.md` reported 129 frontend and 121 backend tests. Those numbers were treated
as historical, not proof. Stage 2 re-ran the current tree and audited every final workbook row.

## 2. Baseline audit

- Branch `main`, HEAD `09a8c7f`; `origin/main` is two commits ahead but contains a large CSS deletion and preview
  artifacts, so it was **not** merged without owner approval.
- Docker/PostgreSQL became available; backend health `UP`, frontend HTTP 200.
- Flyway V1–V15 applied; 14 application tables; private document storage.
- Baseline: backend 121 tests (115 pass, 6 PostgreSQL-profile skips), frontend 129/129, lint 0 errors, build pass.
- Baseline isolated E2E failed on stale UI locators after the UX refactor, not on an API assertion.

Full details: `audit/BASELINE_REPORT.md`.

## 3. Problems found

| Priority | Problem | Resolution |
| --- | --- | --- |
| P1 | US-34 volume unit was inconsistent across roles: the manager showed the stored unit while the translator always showed pages. | Standardized on pages: V16 normalizes and locks `volume_unit`, the unit selector is removed, and both roles display pages. |
| P1 | Sprint 4 isolated E2E spec had stale locators after the UX refactor. | Test spec updated to current Sections navigation, queue class, return URL and status locators; failure logs retained. |
| P0 (submission) | No public working URL. | Open; owner must deploy or provide hosting. |
| P0 (submission) | No public mock-up repository link. | Open; local gallery prepared, owner must publish. |
| P1 | Human usability evidence absent. | Protocols, accounts, templates and handoff prepared; marked PENDING HUMAN TESTING. |
| P2 | README/ARCHITECTURE drift and remote CSS regression. | Documented; final report uses actual code/routes. |
| P2 | DOCX is download-only; rework is a separate page count; closed editor history is not browsable. | Documented as limitations; not falsely claimed. |

No other P0 code defect was confirmed in authentication, CSRF, role isolation, private document storage or the
review lifecycle.

## 4. Implemented fixes

### US-34 pages-only volume unit

- QA-20261209-004 showed `3 words` to the Manager and `3 pages` to the Translator for the same activity.
- Standardized every role on pages: `VolumeUnit` exposes only `PAGES`; V16 normalizes legacy rows and tightens the
  check constraint; manager create/edit no longer accept a unit.
- Removed the Pages/Words/Characters/Lines selectors from both activity creation forms and the edit form.
- Replaced the backend structured-unit test with `alwaysStoresPagesAsTheVolumeUnit`; the frontend manager flow
  asserts that no volume-unit field is sent and that the selector is absent.
- Rework keeps a separate page count and is never merged into first-time translated pages.

### E2E maintenance

- Updated `frontend/e2e/sprint4.spec.ts` to the current UI; no product behavior changed.
- Retained every baseline failure log and the staged rerun logs.

Detailed file list: `reports/IMPLEMENTATION_CHANGELOG.md`.

## 5. User Story status

- 40 workbook rows (34 numbered + 6 Sprint 4 additions), 36 unique stories.
- 36/36 unique stories are **IMPLEMENTED** after the pages-only volume fix, with the documented limitations listed below.
- Rows US-19…US-22 are explicitly merged into US-17 by the workbook; they are retained for traceability, not
  counted as separate implementations.
- Every row has an endpoint, service, entity, test and evidence mapping in `audit/USER_STORY_TRACEABILITY.xlsx`.
- One isolated E2E flow (weekly-version path) remains red/flaky; the same product rules are covered by integration and acceptance tests, but the E2E suite is not claimed green.

## 6. Tests added / run

- Added 1 backend integration test and 1 frontend component test (US-34 pages-only).
- Backend final: 129 tests, 123 passed, 0 failed, 0 errors, 6 PostgreSQL-profile skips.
- Frontend final: 141 tests in 25 files, all passed.
- Lint: 0 errors, 5 existing warnings. Production build: pass.
- Isolated runner: 3/3 PostgreSQL migration/concurrency tests; cross-role Playwright result in
  `testing/FINAL_TESTING_SUMMARY.md`.

No test was deleted, weakened or skipped to obtain a pass.

## 7. Diagrams

Created in Lucid and exported through reproducible local fallbacks:

- System Architecture: `diagrams/system-architecture.png` (Lucid `f315ddf7-f6fd-4ae6-bdf6-843bdc0088f4`).
- ER Diagram: `diagrams/easylang-erd-compact.png` and full `easylang-erd.png` (Lucid
  `431ec13c-91c0-4830-a993-e9b910a95eda`).
- Review sequence: `diagrams/document-review-sequence.png` (Lucid
  `c03d6ac3-6764-4e30-b9eb-3c35b3fa5d76`).
- Lifecycle, cross-role workflow and use case: Graphviz sources and PNG/SVG/PDF.
- Index and mapping: `diagrams/README.md`, `diagrams/DIAGRAM_INDEX.xlsx`.

Lucid created the editable documents, but its MCP PNG export returned `null` in Code Mode; the package states this
honestly and includes Graphviz/Pillow fallback exports. SVG/PDF export from Lucid is not exposed by the current
MCP catalog.

## 8. Documentation

- `documentation/EasyLang_Final_Documentation.docx`
- `documentation/EasyLang_Final_Documentation.pdf` — 53 pages, 4.56 MB, all eight teacher sections on new pages, Times New Roman 12 pt body in
  the DOCX.
- `documentation/Project 3 documentation - 01P.pdf` — template-named copy; **Practice Group must be confirmed**.
- `documentation/DOCUMENTATION_COMPLIANCE_MATRIX.xlsx`.
- `handoff/AIDOS_REVIEW_HANDOFF.md`.

The PDF is a **review draft** until the public URL, public mock-up link and real usability results are supplied.
LibreOffice on macOS embedded the metric-compatible Liberation Serif instead of Times New Roman; the DOCX itself
uses Times New Roman. If the course checks the embedded font name, re-export from Microsoft Word.

## 9. Teacher requirements coverage

| Requirement | Status |
| --- | --- |
| Eight documentation sections | PASS |
| User + functional requirements fully for all stories | PASS |
| Annotated task list | PASS |
| Graphical architecture + comments/legend | PASS (Lucid + local export) |
| Graphical data model + comments | PASS (ERD from actual V15 schema) |
| All UI prototypes/mockups + user tasks | PASS (current-state gallery); **public link BLOCKED** |
| Tools/platforms/language + code per story | PASS |
| Working system URL + configuration | Configuration PASS; **public URL BLOCKED** (localhost only) |
| Usability + Unit + Customer Acceptance tests | Unit/QA PASS; **Usability PENDING HUMAN TESTING** |
| Analysis of results | PASS for automated; human analysis pending |
| ~3 maintenance activities | PASS (3 planned activities) |
| PDF format, 8 sections, ≤20 MB | PASS; font embedding caveat |
| Presentation video ≤15 min, 3 parts, English | Materials PASS; **video team action PENDING** |

## 10. Materials by participant

- **Aidos (Documentation Reviewer):** `handoff/AIDOS_REVIEW_HANDOFF.md`, DOCX/PDF, compliance matrix,
  traceability, diagrams.
- **Human tester / usability coordinator:** `testing/HUMAN_TESTER_HANDOFF.md`,
  `USABILITY_TEST_PROTOCOL.docx`, `USABILITY_RESULTS_TEMPLATE.xlsx`, demo accounts.
- **Video team:** `video-materials/VIDEO_TEAM_HANDOFF.md`, `DEMO_SCENARIO.md`,
  `USER_STORY_DEMO_MATRIX.xlsx`, `TECHNICAL_FACTS.md`, `TESTING_EVIDENCE_INDEX.md`,
  `BACKSTAGE_MATERIALS.md`.
- **Owner/Aibek:** baseline report, implementation changelog, final checklist, blockers, verified commit.

## 11. What a human must still do

1. Confirm Project 3 / Practice Group and rename the PDF if needed.
2. Deploy or provide a public working URL with demo access (HTTPS, Secure cookies, CORS, secret, persistent
   storage).
3. Publish the public mock-up repository and verify the link from a private browser.
4. Run real usability sessions, fill the results workbook, update Section 7.6 and the video.
5. Record and upload the ≤15-minute English video with the three required parts and real team roles.
6. Review Aidos's findings and re-export the final PDF.
7. Review the 2026-12-09 integration and refresh the draft documentation/screenshots against the merged build.

## 12. Can the project be submitted now?

**Not as a complete final submission.** The code, unit/integration/acceptance tests, diagrams and eight-section documentation are ready for review, but
one isolated E2E flow remains red/flaky, and the teacher-required public working URL, public mock-up link and real
usability evidence are still missing. The honest status is **review draft / conditionally ready**, with the blockers listed in
`reports/REMAINING_BLOCKERS.md`. If the course accepts a local demonstration and a protocol-only usability
section, the package can be submitted as a review draft with those limitations explicitly marked; otherwise the
owner must close the blockers first.
