# EL-UX-00 handoff

## Status

Foundation implemented. Runner-owned validation and commit remain pending; this session made no commit.

## Stories and screens changed

- US-01/US-02: role sign-in expectations reconciled with current Chief Editor and Manager workspaces. Shared shell, top bar, role navigation, contextual location, focus and responsive framing changed on every protected route.
- US-36: shared quantity presentation preserves unit labels and distinguishes unknown from measured zero on the Manager progress metric. Existing personal volume, remaining estimate and rework meanings remain separate.
- Existing translator, Chief Editor and Project Manager work pages remain inside the new shell. No backend code, business mutation or migration changed.

## Files

- `frontend/src/styles.css`, `frontend/src/components/WorkspaceLayout.tsx`, `frontend/src/lib/work-presentation.ts`, `frontend/src/pages/TranslatorActivitiesPage.tsx`, `frontend/src/pages/ProjectManagerProgressPage.tsx`.
- `frontend/e2e/auth.spec.ts`, `frontend/e2e/ux-baseline.spec.ts`, `frontend/e2e/ux-shell.spec.ts`, `frontend/src/lib/work-presentation.test.ts`.
- `docs/DESIGN.md`, `docs/ux-guide/screens-before/`, and `docs/ux-guide/runs/` evidence and notes.

## Commands and outcomes

| Command | Outcome |
| --- | --- |
| `cd backend && mvn test` | Baseline PASS: 117 tests, 0 failures/errors, 6 skipped. Backend untouched. |
| `cd frontend && npm ci` | PASS; installed 285 packages from lockfile. No dependency added. |
| `cd frontend && npm test` | Baseline FAIL: 96 pass, 1 pre-existing duplicate-navigation failure. After shell change PASS: 101/101 in 16 files. |
| `cd frontend && npm run lint` | PASS baseline and after changes. |
| `cd frontend && npm run build` | PASS baseline and after changes. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/auth.spec.ts --project=desktop` | Baseline FAIL 5/7 due two stale headings. Final exact stage gate PASS 7/7. |
| `cd frontend && UX_PREVIEW=1 bash ./scripts/run-ux-e2e.sh e2e/ux-shell.spec.ts --project=desktop` | PASS: visited role routes at 1440/1024/390, checked no document overflow and 3px focus, and clicked every Manager main navigation link in one action. |
| `cd frontend && bash ./scripts/run-ux-e2e.sh` | Exploratory full run interrupted after tablet/desktop tests stalled. Tablet auth initially found the responsive profile name hidden; test now asserts its accessible profile button. The interrupted run is not a PASS claim. Stage 00 runner gate is auth desktop. |

## Screenshots

30 loaded before PNGs, covering ten route states at 1440×900, 1024×768 and 390×844, are indexed in `screens-before/INDEX.md`. The open Chief Editor review detail uses a loaded audit capture because the isolated run had no open review. Six post-change viewport previews are in `runs/preview/` for shell critique; final paired after evidence belongs to stage 04.

## Measured budgets

- Main Manager sections: one click from the role navigation in the shell browser test; target ≤2.
- No horizontal document overflow on visited role main routes at 1440, 1024 and 390px; `documentElement.scrollWidth - innerWidth ≤ 1` in the shell test.
- Keyboard first Tab reached a control with a computed outline width ≥3px on each role home.
- Role workflow budgets (record, estimate, review decision, staffing comparison) were NOT RUN in this foundation stage; stages 01–03 measure them after role restructuring.

## Decisions, backlog and next stage

See `DECISIONS.md`, `BACKLOG.md`, and `COMPONENTS.md`. Stage 01 can reuse the shell and shared quantity/date/filter utilities while revising translator task hierarchy. The broader all-project Playwright run should be revisited with test isolation before treating its interrupted result as a regression.
