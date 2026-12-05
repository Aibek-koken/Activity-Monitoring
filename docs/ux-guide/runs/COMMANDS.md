# Stage 00 commands

Run from the repository root unless a command changes directory.

| Check | Command | Environment |
| --- | --- | --- |
| Backend unit/integration | `cd backend && mvn test` | Default test profile; PostgreSQL-specific cases skip without the opt-in database. |
| Frontend unit | `cd frontend && npm test` | Run `npm ci` from `frontend/` first if dependencies are absent. |
| Frontend lint | `cd frontend && npm run lint` | ESLint. |
| Frontend build | `cd frontend && npm run build` | TypeScript and Vite. |
| Isolated browser auth | `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/auth.spec.ts --project=desktop` | Disposable local PostgreSQL, API and Vite; the launcher cleans up. |
| Before screenshots | `cd frontend && UX_CAPTURE_BASELINE=1 bash ./scripts/run-ux-e2e.sh e2e/ux-baseline.spec.ts --project=desktop` | Loads role routes and writes 1440/1024/390 screenshots into `docs/ux-guide/screens-before/`. Run only to replace the frozen baseline deliberately. |
| Stage 00 browser gate | `cd frontend && bash ./scripts/run-ux-e2e.sh e2e/auth.spec.ts --project=desktop` | Runner queue gate for this stage. |
| Shell and viewport check | `cd frontend && UX_PREVIEW=1 bash ./scripts/run-ux-e2e.sh e2e/ux-shell.spec.ts --project=desktop` | The test visits role routes at 1440/1024/390, checks page overflow and focus, then writes optional review images. |
| Broad browser exploration | `cd frontend && bash ./scripts/run-ux-e2e.sh` | All Playwright projects and specs; exploratory for this stage. |

The browser launcher uses a fresh local database, random ports and demo accounts. It is distinct from `npm run test:e2e`, which expects a separately running stack.

## Owner-directive v2 verification (2026-12-05)

```bash
cd frontend && npm test          # 118 passed, 21 files
cd frontend && npm run lint      # 0 errors, 5 warnings
cd frontend && npm run build     # passed
cd backend && mvn test           # 117 tests, 0 failures, 0 errors, 6 skipped
```

Live sweep: temporary Playwright scripts (`frontend/.ux-check*.mjs`) using system Chrome; 58 route/width checks, zero overflow after the 1024 px editorial-team fix. Evidence in `docs/ux-guide/screens-after/v2/`.
