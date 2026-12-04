# EasyLang UX guide

Research date: 2026-12-05 (Asia/Almaty). This is a research and implementation guide, not a product change. Start with [scope](01-sources-and-scope.md), then [audit](02-current-ui-audit.md), [rules](04-ux-rules.md), the relevant role spec, and [plan](10-implementation-plan.md). Story coverage is in [traceability](11-traceability-matrix.md).

## What was studied

The supplied original requirements text; the latest local story workbook (`outputs/sprint5-user-stories-2026-11-26/EasyLang_User_Stories_Sprint_5_6_Updated.xlsx`); current routes, role pages, shared navigation, API types, `docs/STATE.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/API.md`, Sprint 6 status; and selected official product help pages. The prompt's `docs/requirements/` paths do not exist here. The application started locally. Screenshots in `audit-screens/` cover representative role screens at 1440, 1024 and 390px; some early images capture loading states. This is a sampled visual audit, not proof that every state and dialog passed live testing.

## Top problems, in priority order

1. Manager home is Staffing, while risk sits on another route; warning discovery takes a navigation step [US-34; `App.tsx`, `ProjectManagerDashboardPage.tsx`].
2. Staffing combines workload, editors and availability behind three tabs; assignment decisions require context switching [US-27–US-31; `ProjectManagerDashboardPage.tsx`].
3. The mobile staffing list repeats a replacement form in every long row; the main data is hard to scan [US-29–US-30; `audit-screens/project-manager/03-project-manager-390.png`].
4. Manager progress, estimates and risk occupy separate workspaces, so an activity's story is fragmented [US-32–US-35; `ProjectManagerProgressPage.tsx`, `ProjectManagerMonitoringPage.tsx`].
5. Editor home places capacity before the project queue, pushing the next review lower on mobile [US-16, US-23; `audit-screens/chief-editor/home-390.png`].
6. Editor must select a project before seeing its open versions; valid ownership rule, but an extra step for the next check [US-15–US-16; `ChiefEditorDashboardPage.tsx`].
7. Translator daily entry, weekly estimate, version upload, correction and histories live on one long detail page; the next action depends on state but lower sections remain distant [US-06, US-09, US-12–US-14; `TranslatorActivityDetailPage.tsx`].
8. Review decision shares the PDF workbench's side column with marks, time and cycles; decision discoverability needs mobile validation [US-17–US-18; `ChiefEditorReviewDetailPage.tsx`].
9. Current manager “available” means no open activity in owned projects, not calendar availability; the label can overpromise [US-28; `ProjectManagerDashboardPage.tsx`].
10. Current documents disagree on age and scope: `AGENTS.md` and some plans describe Sprint 3/4 as pending while `STATE.md` and code show later work. UX changes must follow code and current workbook [US-01–US-36].

## Top decisions

1. Make each role's first screen answer the three questions in [rules](04-ux-rules.md) [US-03, US-16, US-34].
2. Put risk before staffing on the manager entry view; retain dedicated staffing tools [US-28–US-35].
3. Keep the manager's project → activity hierarchy as the location model [US-24, US-27, US-32].
4. Put activity identity and state next to its next permitted action [US-04, US-06, US-09, US-12–US-14].
5. Keep personal translated volume distinct from activity-wide remaining estimate [US-06, US-09].
6. Keep the editor's document and linked marks as the review workbench's focus [US-17, US-20].
7. Show unknown separately from zero and unscored reviews separately from known hours [US-23, US-32–US-33].
8. Keep filters in the URL when moving list → detail → back [US-05, US-16, US-24].
9. Use one label and state vocabulary for the same activity across roles [US-02, US-04, US-32].
10. Validate changes with mobile screenshots, interaction counts and existing role/security tests [US-01–US-36].

## Limits and team questions

Counts in this guide are code-derived path counts, not observed completion timings. The current API does not provide a true calendar schedule, so availability should be labelled as assignment load, not a free period [US-28]. Confirm whether manager risk should become the `/project-manager` entry route and whether the historical `S4-C`–`S4-F` rows remain in the next implementation scope. No reference screenshots were copied; source notes contain URLs.
