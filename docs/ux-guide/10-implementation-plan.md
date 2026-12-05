# Later UI implementation plan

This is a plan only. No application code changed during research.

| Sprint | Goal and likely files | Acceptance and risk | Backlog |
| --- | --- | --- | --- |
| 0 — shared foundation | Vocabulary, responsive shell, table/row/filter/status/metric conventions. `frontend/src/styles.css`, `components/WorkspaceLayout.tsx`, navigation components, formatting helpers [US-02–US-05, US-15, US-24, US-32] | Screens at 1440/1024/390 have no page overflow; keyboard/focus/contrast checks; existing auth and route tests pass. Risk: broad CSS regressions. | New branding or library migration |
| 1 — Translator | Task list, work page and reminder destinations. `pages/TranslatorActivitiesPage.tsx`, `TranslatorActivityDetailPage.tsx`, notification/history components [US-03–US-14, S4-A, S4-B] | Daily entry ≤3, estimate from reminder ≤3, correction ≤2; mobile forms and all states; translator tests plus cross-role E2E. Risk: lifecycle state combinations. | Whole-activity percentage without total |
| 2 — Chief Editor | Project/queue hierarchy and review workbench. `ChiefEditorDashboardPage.tsx`, `ChiefEditorReviewDetailPage.tsx`, PDF/mark components [US-15–US-23] | Next version ≤2, decision after marks ≤2; DOCX download state, PDF mobile read/decision, queue unknowns; editor tests/E2E. Risk: PDF interaction at 390px. | Full DOCX editor |
| 3 — Project Manager | Risk entry, staffing context and activity drill-down. Manager pages and manager navigation [US-24, US-27–US-36] | Risk ≤1, candidate comparison ≤2, replacement ≤4; explicit availability definition; manager tests/E2E. Risk: high-density table at 390px. | Calendar-based availability, new watchlist |
| 4 — integration | Submission → review → correction → monitoring, final visual/wording pass. Role pages and tests [US-01–US-36, S4-A, S4-B] | Before/after screenshots at 1440/1024/390; no horizontal overflow; backend tests, frontend tests/lint/build and isolated E2E pass; known failures recorded. | Historical estimate chart if API lacks series |

The shared-file restriction is a sequencing rule: Sprint 0 establishes shared components/tokens; later sprints should reuse them and propose any needed shared change for integration review rather than silently diverging [US-02].
