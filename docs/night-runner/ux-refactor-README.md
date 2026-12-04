# EasyLang UX overnight run

Five sequential stages: `EL-UX-00` shared foundation and baseline; `01` Translator; `02` Chief Editor; `03` Project Manager; `04` cross-role integration and report. The [queue](ux-refactor-queue.json) contains the actual tasks. The user's final prompt informed this queue; its narrow per-role file lists were relaxed to permit a coherent, substantial UI redesign. The product invariants remain: server-owned authorization, CSRF, immutable review decisions, distinct weekly/final versions, rework and unknown values, units, and no fictional metrics.

## Check, preview, run

From the EasyLang repository root:

```bash
python3 scripts/ux_night_runner.py --check
python3 scripts/ux_night_runner.py --dry-run
caffeinate -i python3 scripts/ux_night_runner.py --run --unrestricted
```

`--unrestricted` passes Codex's no-approval, full-access flag. It is appropriate only on a trusted machine with this reviewed queue and an isolated worktree. Without it, Codex uses `--approve-for-me`. The runner itself does not push or deploy.

`--run` processes all five stages without a task-count or time cutoff. A transient usage/network error waits 15 minutes and retries the same stage. A failed validation gets up to three additional Codex repair sessions. A persistent failure, a protected-file edit, or an agent-reported blocker stops dependent work and records the reason. Continuing after such a failure would make later results unreliable. Resume an inspected blocker with `--run --retry-blocked`.

## Where work goes

The runner creates branch `ux-refactor-night` in `../soe_202_proj_ux`. The current `main` worktree is untouched. Because this checkout currently has uncommitted changes and an untracked UX guide, the runner copies the tracked diff plus selected untracked guide/runner files into the UX worktree and makes an explicit **baseline snapshot commit there** before stage 00. Review `baseline_paths` and `baseline_commit` in `.agent-runs/ux-refactor/progress.json`; they are not UX-stage work. Each successful stage receives one separate commit, after runner-owned tests. No commit is made on `main` and nothing is pushed.

Status and evidence:

```bash
python3 scripts/ux_night_runner.py --status
git -C ../soe_202_proj_ux log --oneline --max-count=7
```

Prompts, logs, lock and progress live under `.agent-runs/ux-refactor/`. Agent handoffs, decisions, backlog, baseline, screenshots and the morning report live under `docs/ux-guide/runs/` and `docs/ux-guide/screens-before|after/` in the UX worktree. The progress JSON records each commit hash; a commit cannot contain its own hash, so handoffs refer to this record.

## Validation and recovery

Each stage runs frontend unit tests, lint and production build. Stage 00/04 and any stage changing backend code also run `mvn test`. Each stage runs Playwright against a **disposable local PostgreSQL instance** using `frontend/scripts/run-ux-e2e.sh`; the final stage runs all Playwright specs. The script starts its own API and Vite on temporary ports and removes only its temporary database/files. It does not connect to the normal Compose database. The runner checks changed paths before committing; all frontend source and tests are allowed in every stage so the redesign is not blocked by artificial ownership boundaries. Migrations and backend security files remain protected.

Preparation smoke on 2026-12-05: the isolated launcher worked; desktop `e2e/auth.spec.ts` passed 5 of 7 tests. Two tests still expect the old “Welcome, Elias/Oliver” workspace headings and fail against the current Chief Editor/Manager screens. Stage 00 records that baseline and updates the stale expectations while keeping role access assertions meaningful. This is an existing test mismatch, not a launcher failure.

If blocked: read `.agent-runs/ux-refactor/EL-UX-0N.log`, `progress.json`, and the stage handoff in the UX worktree. Fix the cause in that worktree, then use `--run --retry-blocked`; it keeps partial work and does not reset files. Do not switch back to `main` to repair the UX branch. The original Sprint 4 runner and its `.agent-runs/sprint4/` worktree are unrelated.
