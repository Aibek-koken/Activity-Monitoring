#!/usr/bin/env python3
"""Run the five EasyLang UX stages in separate Codex sessions and one Git worktree.

Preparation modes do not start an agent or create a worktree. --run deliberately
continues through every passing stage; a genuine unresolved failure is recorded
and stops dependent work instead of committing a broken state.
"""

from __future__ import annotations

import argparse
import fcntl
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
QUEUE = ROOT / "docs/night-runner/ux-refactor-queue.json"
RUN = ROOT / ".agent-runs/ux-refactor"
TREE = ROOT.parent / "soe_202_proj_ux"
BRANCH = "ux-refactor-night"
PROGRESS = RUN / "progress.json"
TRANSIENT = re.compile(
    r"rate limit|usage limit|session limit|try again after|resets? at|"
    r"workspace routing discovery failed|connection failed|request timed out|"
    r"failed to refresh available models",
    re.I,
)
PROTECTED = (
    "backend/src/main/resources/db/migration/",
    "backend/src/main/java/com/easylang/activitymonitoring/security/",
    "backend/src/main/java/com/easylang/activitymonitoring/config/SecurityConfig.java",
    "backend/src/main/java/com/easylang/activitymonitoring/service/AuthService.java",
    "backend/src/main/java/com/easylang/activitymonitoring/service/JwtService.java",
    "backend/src/main/java/com/easylang/activitymonitoring/controller/AuthController.java",
    "backend/src/main/java/com/easylang/activitymonitoring/common/SecurityErrorWriter.java",
    "scripts/ux_night_runner.py",
    "docs/night-runner/ux-refactor-queue.json",
)
BASELINE_UNTRACKED = (
    "docs/ux-guide/",
    "docs/ux-references/",
    "docs/night-runner/ux-refactor-queue.json",
    "docs/night-runner/ux-refactor-README.md",
    "scripts/ux_night_runner.py",
    "frontend/scripts/run-ux-e2e.sh",
)


def command(argv: list[str], *, cwd: Path = ROOT, input_bytes: bytes | None = None,
            log: Path | None = None, timeout: int | None = None) -> subprocess.CompletedProcess[bytes]:
    if log:
        log.parent.mkdir(parents=True, exist_ok=True)
        with log.open("ab") as output:
            output.write(("\n$ " + " ".join(argv) + "\n").encode())
            output.flush()
            return subprocess.run(argv, cwd=cwd, input=input_bytes, stdout=output,
                                  stderr=subprocess.STDOUT, timeout=timeout, check=False)
    return subprocess.run(argv, cwd=cwd, input=input_bytes, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=timeout, check=False)


def checked(argv: list[str], *, cwd: Path = ROOT, input_bytes: bytes | None = None) -> bytes:
    result = command(argv, cwd=cwd, input_bytes=input_bytes)
    if result.returncode:
        raise RuntimeError(f"{' '.join(argv)}: {result.stderr.decode(errors='replace')[:1200]}")
    return result.stdout


def git(*args: str, cwd: Path = ROOT, input_bytes: bytes | None = None) -> bytes:
    return checked(["git", *args], cwd=cwd, input_bytes=input_bytes)


def load_queue() -> list[dict]:
    data = json.loads(QUEUE.read_text())
    tasks = data["tasks"]
    expected = [f"EL-UX-{index:02d}" for index in range(5)]
    if [task.get("id") for task in tasks] != expected:
        raise RuntimeError(f"Queue must contain exactly {', '.join(expected)} in order")
    for task in tasks:
        if not all(task.get(key) for key in ("title", "stories", "guide", "goal", "work", "acceptance")):
            raise RuntimeError(f"Incomplete task {task.get('id')}")
        for name in task["guide"]:
            if not (ROOT / "docs/ux-guide" / name).is_file():
                raise RuntimeError(f"Missing guide file: {name}")
    return tasks


def codex_binary(override: str | None) -> str:
    requested = override or os.environ.get("CODEX_BIN") or "codex"
    found = shutil.which(requested)
    if not found:
        candidates = sorted(
            (Path.home() / ".vscode/extensions").glob("openai.chatgpt-*/bin/*/codex"),
            key=lambda path: path.stat().st_mtime, reverse=True,
        )
        found = str(candidates[0]) if candidates else None
    if not found or not os.access(found, os.X_OK):
        raise RuntimeError("Codex CLI not found; use --codex-bin /absolute/path/to/codex")
    return found


def save(data: dict) -> None:
    RUN.mkdir(parents=True, exist_ok=True)
    temporary = PROGRESS.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    temporary.replace(PROGRESS)


def progress_for(tasks: list[dict]) -> dict:
    if PROGRESS.exists():
        data = json.loads(PROGRESS.read_text())
        if list(data["tasks"]) != [task["id"] for task in tasks]:
            raise RuntimeError("Queue changed after run began; review progress before resuming")
        return data
    return {"branch": BRANCH, "worktree": str(TREE), "baseline_commit": None,
            "tasks": {task["id"]: {"status": "pending", "attempts": 0, "commit": None}
                      for task in tasks}}


def repo_changed_paths() -> list[str]:
    modified = git("diff", "--name-only", "HEAD", cwd=TREE).decode().splitlines()
    untracked = git("ls-files", "--others", "--exclude-standard", cwd=TREE).decode().splitlines()
    return sorted(set(modified + untracked))


def allowed_path(path: str) -> bool:
    if path.startswith(PROTECTED):
        return False
    return path.startswith(("frontend/", "backend/", "docs/")) or path == "README.md"


def prepare_tree(data: dict) -> None:
    if TREE.exists():
        actual = git("branch", "--show-current", cwd=TREE).decode().strip()
        if actual != BRANCH:
            raise RuntimeError(f"Existing worktree has branch {actual!r}, expected {BRANCH}")
        if not data["baseline_commit"]:
            raise RuntimeError("Worktree exists but no baseline record; inspect before retrying")
        return
    if data["baseline_commit"]:
        raise RuntimeError("Baseline exists but worktree is missing; inspect before retrying")
    RUN.mkdir(parents=True, exist_ok=True)
    git("worktree", "add", "-b", BRANCH, str(TREE), "HEAD")
    try:
        patch = git("diff", "--binary", "HEAD")
        if patch:
            git("apply", "--binary", "-", cwd=TREE, input_bytes=patch)
        untracked = git("ls-files", "--others", "--exclude-standard", "-z").split(b"\0")
        for encoded in untracked:
            if not encoded:
                continue
            relative = encoded.decode()
            if not relative.startswith(BASELINE_UNTRACKED):
                continue
            source = ROOT / relative
            if not source.is_file():
                continue
            target = TREE / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
        # Baseline is an explicit snapshot on the UX branch. Main is unchanged.
        git("add", "-A", cwd=TREE)
        staged = git("diff", "--cached", "--name-only", cwd=TREE).decode().splitlines()
        if not staged or not (TREE / "docs/ux-guide/11-traceability-matrix.md").is_file():
            raise RuntimeError("Baseline snapshot is incomplete")
        git("commit", "-m", "chore(ux): snapshot current EasyLang worktree", cwd=TREE)
        data["baseline_commit"] = git("rev-parse", "HEAD", cwd=TREE).decode().strip()
        data["baseline_paths"] = staged
        save(data)
    except Exception:
        # Keep the newly created worktree for inspection; never delete user data.
        raise


def prompt_for(task: dict, data: dict, repair: str | None = None) -> str:
    previous = [f"{key}: {value['status']} ({value['commit'] or 'no commit'})"
                for key, value in data["tasks"].items() if value["status"] == "done"]
    guide = ", ".join("docs/ux-guide/" + item for item in task["guide"])
    bullets = "\n".join(f"- {item}" for item in task["work"])
    acceptance = "\n".join(f"- {item}" for item in task["acceptance"])
    return f"""You are implementing ONE stage of a five-stage EasyLang UX refactor on branch {BRANCH}.
Stage: {task['id']} — {task['title']}
Goal: {task['goal']}
Stories: {', '.join(task['stories'])}
Previous stages: {'; '.join(previous) or 'none'}

Read AGENTS.md, docs/STATE.md, docs/ARCHITECTURE.md, docs/DESIGN.md, then {guide}.
Read the current code for the screens you change. The current workbook in outputs/sprint5-user-stories-2026-11-26/ has authoritative story numbering. Read recent handoffs in docs/ux-guide/runs/ if present. Apply the frontend-design skill to the visual direction. The attached night-run prompt was planning input; this queue and the user's request authorize a broad UI refactor. The guide's old shared-file phase boundary is advisory: you may change shared frontend styles/components in ANY stage when needed for a coherent result.

Work to finish in this stage:
{bullets}

Acceptance:
{acceptance}

Operational rules:
- Make a substantial, polished redesign of the UI, including layout, hierarchy, typography and responsive behavior; do not settle for small cosmetic tweaks. Preserve the story-backed workflows and meaningful existing data.
- All frontend files and tests are in scope for this stage. Backend changes are allowed only for additive read-only fields on existing responses when the UI cannot otherwise show story-required data. Do not alter migrations, JWT, CSRF, authorization, ownership, demo production gating, or existing business mutations.
- Do not invent percentages, trends, availability or zero values. Separate personal volume, remaining estimate, rework, units, and unscored reviews. Keep DOCX download-only and review decisions immutable.
- You may add a dependency only if existing tools cannot accomplish a required UI behavior; record its reason and verify build. No new product feature unrelated to the story set.
- Update docs/STATE.md at the end of this stage, preserving previous entries and all existing user edits.
- Put loaded 1440x900, 1024x768 and 390x844 screenshots in docs/ux-guide/screens-before/ for stage 00 and docs/ux-guide/screens-after/<role>/ for later stages. Include an INDEX.md with route, state and story IDs. Stage 04 completes the remaining after images and compares pairs.
- Write docs/ux-guide/runs/handoff-{task['id']}.md with Status, stories/screens changed, files, actual commands and outcomes, screenshots, measured budgets, decisions, backlog and next-stage notes. Write truthful NOT RUN where necessary. Also update runs/BACKLOG.md and runs/DECISIONS.md for open items.
- Do not commit, push, start the next stage, run the runner itself, or discard pre-existing work. The runner performs validation and commit after this session.
- If interrupted or this is a repair pass, inspect current diff first; continue from it.
{('REPAIR THIS FAILED GATE: ' + repair) if repair else ''}
"""


def agent_command(binary: str, unrestricted: bool) -> list[str]:
    flags = ["--dangerously-bypass-approvals-and-sandbox"] if unrestricted else ["--approve-for-me"]
    return [binary, "exec", "-C", str(TREE), *flags, "-"]


def run_agent(task: dict, data: dict, binary: str, unrestricted: bool,
              repair: str | None, log: Path, retry_delay: int) -> int:
    prompt_path = RUN / f"{task['id']}.prompt.md"
    prompt_path.write_text(prompt_for(task, data, repair))
    while True:
        start = log.stat().st_size if log.exists() else 0
        with prompt_path.open("rb") as source, log.open("ab") as output:
            output.write(f"\n=== Agent session {datetime.now().isoformat()} ===\n".encode())
            output.flush()
            result = subprocess.run(agent_command(binary, unrestricted), cwd=TREE,
                                    stdin=source, stdout=output, stderr=subprocess.STDOUT)
        if result.returncode == 0:
            return 0
        with log.open("rb") as source:
            source.seek(start)
            tail = source.read()[-12000:].decode(errors="replace")
        if TRANSIENT.search(tail):
            print(f"{task['id']}: transient Codex failure; retrying same stage in {retry_delay}s", flush=True)
            time.sleep(retry_delay)
            continue
        return result.returncode


def validations(task: dict, paths: list[str]) -> list[list[str]]:
    checks = [
        ["npm", "test"],
        ["npm", "run", "lint"],
        ["npm", "run", "build"],
    ]
    # Backend is checked at baseline/final and whenever any backend file changed.
    if task["id"] in ("EL-UX-00", "EL-UX-04") or any(path.startswith("backend/") for path in paths):
        checks.append(["mvn", "test"])
    checks.append(["bash", "frontend/scripts/run-ux-e2e.sh", *task["e2e"]])
    return checks


def evidence_error(task: dict) -> str | None:
    guide = TREE / "docs/ux-guide"
    runs = guide / "runs"
    if task["id"] == "EL-UX-00":
        for name in ("BASELINE.md", "COMMANDS.md", "COMPONENTS.md"):
            if not (runs / name).is_file():
                return f"Missing runs/{name}"
        if len(list((guide / "screens-before").rglob("*.png"))) < 9:
            return "Fewer than nine before screenshots; capture three roles at three widths"
    if task["id"] in ("EL-UX-01", "EL-UX-02", "EL-UX-03"):
        role = {"EL-UX-01": "translator", "EL-UX-02": "chief-editor",
                "EL-UX-03": "project-manager"}[task["id"]]
        if len(list((guide / "screens-after" / role).rglob("*.png"))) < 3:
            return f"Missing 1440/1024/390 after screenshots for {role}"
    if task["id"] == "EL-UX-04":
        if not (runs / "MORNING_REPORT.md").is_file():
            return "Missing runs/MORNING_REPORT.md"
        before = list((guide / "screens-before").rglob("*.png"))
        after = list((guide / "screens-after").rglob("*.png"))
        if len(after) < len(before):
            return f"After screenshots ({len(after)}) do not cover before screenshots ({len(before)})"
    return None


def validate(task: dict, paths: list[str], log: Path) -> str | None:
    for argv in validations(task, paths):
        cwd = TREE / "frontend" if argv[0] == "npm" else TREE / "backend" if argv[0] == "mvn" else TREE
        try:
            result = command(argv, cwd=cwd, log=log, timeout=3600)
        except subprocess.TimeoutExpired:
            return f"timeout: {' '.join(argv)}"
        if result.returncode:
            return f"exit {result.returncode}: {' '.join(argv)}"
    return None


def run_stage(task: dict, data: dict, binary: str, unrestricted: bool,
              retry_delay: int, max_repairs: int) -> bool:
    item = data["tasks"][task["id"]]
    log = RUN / f"{task['id']}.log"
    repair = None
    item["status"] = "in_progress"
    save(data)
    for attempt in range(max_repairs + 1):
        item["attempts"] += 1
        save(data)
        print(f"Starting {task['id']} session {item['attempts']}: {task['title']}", flush=True)
        code = run_agent(task, data, binary, unrestricted, repair, log, retry_delay)
        if code:
            repair = f"Codex exited with code {code}; inspect {log} and resume the same task."
        else:
            paths = repo_changed_paths()
            bad = [path for path in paths if not allowed_path(path)]
            handoff = TREE / "docs/ux-guide/runs" / f"handoff-{task['id']}.md"
            if bad:
                repair = "Out-of-scope or protected paths changed: " + ", ".join(bad)
            elif not paths:
                repair = "No changes were made; complete this stage and write its handoff."
            elif task["id"] != "EL-UX-04" and not any(path.startswith("frontend/src/") for path in paths):
                repair = "This redesign stage changed no frontend source; complete the requested UI work."
            elif not handoff.is_file() or "Status" not in handoff.read_text():
                repair = f"Missing or incomplete {handoff.relative_to(TREE)}."
            elif re.search(r"Status\s*:\s*BLOCKED", handoff.read_text(), re.I):
                repair = "Agent marked the task BLOCKED; inspect handoff."
                break
            else:
                repair = evidence_error(task) or validate(task, paths, log)
                if repair is None:
                    # Validation may change files; inspect scope again before committing.
                    paths = repo_changed_paths()
                    bad = [path for path in paths if not allowed_path(path)]
                    if bad:
                        repair = "Validation changed protected/out-of-scope paths: " + ", ".join(bad)
                    else:
                        git("add", "-A", cwd=TREE)
                        message = f"ux({task['id']}): {task['title'].lower()}"
                        body = "Stories: " + ", ".join(task["stories"])
                        git("commit", "-m", message, "-m", body, cwd=TREE)
                        item["status"] = "done"
                        item["commit"] = git("rev-parse", "HEAD", cwd=TREE).decode().strip()
                        item["files"] = paths
                        save(data)
                        print(f"Completed {task['id']}: {item['commit'][:12]}", flush=True)
                        return True
        print(f"{task['id']} needs repair: {repair}; log: {log}", flush=True)
        if attempt < max_repairs:
            continue
    item["status"] = "blocked"
    item["reason"] = repair
    save(data)
    print(f"Blocked {task['id']}: {repair}. Resume with --run --retry-blocked after review.", file=sys.stderr)
    return False


def preflight(tasks: list[dict], binary: str) -> None:
    git("rev-parse", "--show-toplevel")
    for relative in ("frontend/package.json", "backend/pom.xml", "docs/ux-guide/11-traceability-matrix.md",
                     "frontend/scripts/run-ux-e2e.sh"):
        if not (ROOT / relative).is_file():
            raise RuntimeError(f"Missing {relative}")
    help_text = checked([binary, "exec", "--help"]).decode()
    if "--approve-for-me" not in help_text or "--dangerously-bypass-approvals-and-sandbox" not in help_text:
        raise RuntimeError("Codex CLI options changed; inspect `codex exec --help`")
    for executable in ("git", "npm", "mvn", "python3", "bash"):
        if not shutil.which(executable):
            raise RuntimeError(f"Missing required executable: {executable}")
    if not shutil.which("initdb") and not Path("/Applications/Postgres.app/Contents/Versions/latest/bin/initdb").is_file():
        raise RuntimeError("Isolated E2E requires PostgreSQL initdb/pg_ctl/createdb")
    if TREE.exists() and not (TREE / ".git").exists():
        raise RuntimeError(f"Target path exists and is not a worktree: {TREE}")
    print(f"Ready: {len(tasks)} stages; Codex: {binary}; worktree: {TREE}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="validate setup only")
    mode.add_argument("--dry-run", action="store_true", help="print the five-stage sequence without creating a worktree")
    mode.add_argument("--status", action="store_true", help="show saved progress")
    mode.add_argument("--run", action="store_true", help="run all five stages, resuming completed stages")
    parser.add_argument("--codex-bin", help="override Codex CLI path")
    parser.add_argument("--unrestricted", action="store_true", help="Codex full filesystem/network access without approval prompts; use only in this trusted local worktree")
    parser.add_argument("--retry-blocked", action="store_true", help="resume an inspected blocked stage without resetting its worktree")
    parser.add_argument("--retry-delay", type=int, default=900, help="seconds between transient Codex retries; default 900")
    parser.add_argument("--max-repairs", type=int, default=3, help="repair sessions after a failed gate; default 3")
    args = parser.parse_args()
    tasks = load_queue()
    data = progress_for(tasks)
    if args.status:
        print(f"Worktree: {TREE}\nBaseline: {data['baseline_commit'] or 'not created'}")
        for task in tasks:
            item = data["tasks"][task["id"]]
            print(f"{task['id']}: {item['status']} ({item['commit'] or 'no commit'})")
        return 0
    binary = codex_binary(args.codex_bin)
    preflight(tasks, binary)
    if args.check:
        return 0
    if args.dry_run:
        for task in tasks:
            print(f"{task['id']}: {task['title']} — {', '.join(task['stories'])}")
        print("No agent or worktree started. --run executes the full sequence.")
        return 0
    if args.retry_delay < 1 or args.max_repairs < 0:
        raise RuntimeError("retry-delay must be positive and max-repairs nonnegative")
    RUN.mkdir(parents=True, exist_ok=True)
    with (RUN / "runner.lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise RuntimeError("Another UX runner is active") from exc
        prepare_tree(data)
        for task in tasks:
            item = data["tasks"][task["id"]]
            if item["status"] == "done":
                continue
            if item["status"] == "blocked":
                if not args.retry_blocked:
                    raise RuntimeError(f"{task['id']} is blocked: {item.get('reason')}; inspect log, then use --retry-blocked")
                item["status"] = "pending"
                save(data)
            if not run_stage(task, data, binary, args.unrestricted, args.retry_delay, args.max_repairs):
                return 1
        print(f"All five UX stages completed. Review branch {BRANCH} at {TREE}; nothing was pushed.")
        return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (RuntimeError, ValueError, OSError, subprocess.TimeoutExpired) as error:
        print(f"UX runner error: {error}", file=sys.stderr)
        raise SystemExit(2)
