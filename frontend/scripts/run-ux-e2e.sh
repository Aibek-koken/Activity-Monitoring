#!/usr/bin/env bash
# Disposable PostgreSQL + API + Vite for the UX Playwright suite.
set -euo pipefail

specs=()
options=()
for arg in "$@"; do
  if [[ "$arg" == *.spec.ts ]]; then specs+=("$arg"); else options+=("$arg"); fi
done
if (( ${#specs[@]} == 0 )); then
  # A full-suite invocation still needs one disposable database per spec file.
  for path in "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"/e2e/*.spec.ts; do
    specs+=("e2e/${path##*/}")
  done
fi
if (( ${#specs[@]} > 1 )); then
  # Write-through specs share seeded activity IDs. Give each file a fresh database.
  for spec in "${specs[@]}"; do
    if (( ${#options[@]} )); then bash "$0" "$spec" "${options[@]}"
    else bash "$0" "$spec"
    fi
  done
  exit 0
fi

frontend_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
repo_dir="$(cd "$frontend_dir/.." && pwd -P)"
run_dir="$(mktemp -d "${TMPDIR:-/tmp}/easylang-ux-e2e.XXXXXX")"
pg_dir="$run_dir/postgres"
socket_dir="$run_dir/socket"
api_log="$run_dir/api.log"
web_log="$run_dir/web.log"
api_pid=""
web_pid=""
pg_started=0

if command -v initdb >/dev/null 2>&1; then
  pg_bin="$(dirname "$(command -v initdb)")"
elif [[ -x /Applications/Postgres.app/Contents/Versions/latest/bin/initdb ]]; then
  pg_bin=/Applications/Postgres.app/Contents/Versions/latest/bin
else
  echo 'PostgreSQL tools are required: initdb, pg_ctl and createdb.' >&2
  exit 1
fi

port() {
  python3 - <<'PY'
import socket
with socket.socket() as server:
    server.bind(('127.0.0.1', 0))
    print(server.getsockname()[1])
PY
}

pg_port="$(port)"
api_port="$(port)"
web_port="$(port)"
db_name=easylang_ux_e2e
db_url="jdbc:postgresql://127.0.0.1:${pg_port}/${db_name}"

cleanup() {
  local result=$?
  trap - EXIT INT TERM
  set +e
  [[ -n "$web_pid" ]] && { kill "$web_pid" 2>/dev/null; wait "$web_pid" 2>/dev/null; }
  [[ -n "$api_pid" ]] && { kill "$api_pid" 2>/dev/null; wait "$api_pid" 2>/dev/null; }
  [[ "$pg_started" == 1 ]] && "$pg_bin/pg_ctl" -D "$pg_dir" -m fast -w -t 20 stop >/dev/null 2>&1
  if [[ $result -ne 0 ]]; then
    echo 'UX E2E failed; last API/Web log lines:' >&2
    [[ -f "$api_log" ]] && tail -n 50 "$api_log" >&2
    [[ -f "$web_log" ]] && tail -n 30 "$web_log" >&2
  fi
  rm -rf -- "$run_dir"
  exit "$result"
}
trap cleanup EXIT INT TERM

wait_for() {
  local label="$1" url="$2" pid="$3" log="$4"
  for _ in $(seq 1 90); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then return 0; fi
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "$label exited before readiness." >&2
      tail -n 60 "$log" >&2 || true
      return 1
    fi
    sleep 1
  done
  echo "$label did not become ready within 90 seconds." >&2
  tail -n 60 "$log" >&2 || true
  return 1
}

mkdir -p "$socket_dir" "$run_dir/documents"
"$pg_bin/initdb" -D "$pg_dir" --auth=trust --encoding=UTF8 --locale=C --username=easylang >/dev/null
"$pg_bin/pg_ctl" -D "$pg_dir" -o "-h 127.0.0.1 -p $pg_port -k $socket_dir" -w -t 30 start >/dev/null
pg_started=1
"$pg_bin/createdb" -h 127.0.0.1 -p "$pg_port" -U easylang "$db_name"

(
  cd "$repo_dir/backend"
  DB_URL="$db_url" DB_USERNAME=easylang DB_PASSWORD=e2e-only \
  SERVER_PORT="$api_port" DOCUMENT_STORAGE_ROOT="$run_dir/documents" \
  APP_SEED_DEMO_PORTFOLIO=false REMINDER_SCHEDULING_ENABLED=false \
  ALLOWED_ORIGINS="http://127.0.0.1:$web_port" mvn spring-boot:run
) >"$api_log" 2>&1 &
api_pid=$!
wait_for API "http://127.0.0.1:$api_port/actuator/health" "$api_pid" "$api_log"

# Actuator can answer before the transactional demo ApplicationRunner commits.
# Browser sign-in must wait for the seeded user and activity to become visible.
for _ in $(seq 1 90); do
  seeded=$("$pg_bin/psql" -h 127.0.0.1 -p "$pg_port" -U easylang -d "$db_name" -Atqc \
    "SELECT EXISTS (SELECT 1 FROM app_users WHERE email = 'translator@easylang.local') AND EXISTS (SELECT 1 FROM activities WHERE activity_number = 'EL-2026-002')" 2>/dev/null || true)
  if [[ "$seeded" == t ]]; then break; fi
  if ! kill -0 "$api_pid" 2>/dev/null; then echo 'API exited before demo seed completed.' >&2; exit 1; fi
  sleep 1
done
if [[ "$seeded" != t ]]; then echo 'Demo seed did not become ready within 90 seconds.' >&2; exit 1; fi

(
  cd "$frontend_dir"
  VITE_BACKEND_PROXY_TARGET="http://127.0.0.1:$api_port" \
  npm run dev -- --host 127.0.0.1 --port "$web_port" --strictPort
) >"$web_log" 2>&1 &
web_pid=$!
wait_for Vite "http://127.0.0.1:$web_port/login" "$web_pid" "$web_log"

cd "$frontend_dir"
E2E_ISOLATED_DB=true E2E_BASE_URL="http://127.0.0.1:$web_port" \
E2E_API_BASE_URL="http://127.0.0.1:$web_port/api" npm run test:e2e -- "$@" --workers=1
