# EasyLang Video Demo Scenario

Use demo accounts and fictional data only. Do not show the password on camera. Pre-open tabs to avoid waiting.

## Preparation

```bash
docker compose up -d --wait
cd backend && mvn spring-boot:run
cd frontend && npm run dev
```

Open http://localhost:5173. Verify `/actuator/health` = UP.

Accounts (fictional):

| Role | Email | Password |
| --- | --- | --- |
| Translator | translator@easylang.local | Demo123! |
| Chief Editor | editor@easylang.local | Demo123! |
| Project Manager | manager@easylang.local | Demo123! |

Prefer an activity that already has work, for example `EL-2026-001 · Privacy policy translation`
(Central Asia Legal Portal) for the translator, and an open review for the editor. If a state-changing demo is
needed, use a fresh activity so the main demo data remains intact. Do not run the demo against the isolated test
database.

## Part I — System presentation (≈11 minutes)

### Scene 1 — Project Manager creates the work (2.5 min)

1. Sign in as `manager@easylang.local`.
2. Show the **Command center**: risk-first priorities, project context and direct actions.
3. Open **Projects → Central Asia Legal Portal**.
4. Click **New activity**. Enter a fictional number/name, start and due dates, and choose **Words** in the
   **Volume unit** field (this is the Stage 2 US-34 fix).
5. Show the responsible/supporting translator picker and the editorial team. Assign a translator and save.
6. Return to **Activity monitoring** and point out risk reasons, unit-aware amounts and the activity link.

Narration: "The manager creates the activity and its team in one flow; planned dates are not daily records, and
the volume unit prevents meaningless mixed reports."

### Scene 2 — Translator records and submits (3 min)

1. Sign out; sign in as `translator@easylang.local`.
2. Show **Assigned activities**: search, role/status filters, next action and personal volume.
3. Open `EL-2026-001 · Privacy policy translation`.
4. Open **Daily record**; enter a small fictional volume and hours; show the confirmation; save.
5. Open **Weekly estimate**; enter `0`; confirm; explain that zero makes Finish available but does not auto-finish.
6. Open **Versions**; show the weekly/final upload distinction; upload a synthetic one-page PDF; submit.
7. Show the final receipt and the review history entry.

Narration: "The translator owns the record; every write is confirmed, and the weekly/final version creates an
immutable review cycle."

### Scene 3 — Chief Editor checks and decides (3 min)

1. Sign out; sign in as `editor@easylang.local` (or `editor2@easylang.local` for Sofia's projects).
2. Open **Assigned projects**; show responsible vs assisting and attention ordering.
3. Open **Review queue**; filter by project/kind; show cycle, marks and estimate-needed labels.
4. Open the submitted review. Show the PDF, add a highlight or box with a comment (keep it short).
5. Save **1 h 45 min** expected time.
6. Enter feedback and pages to redo; click **Return for correction** and confirm.
7. Show the queue and the returned state.

Narration: "One decision closes the cycle; the feedback, marks and exact pages go back to the responsible
translator in the same transaction."

### Scene 4 — Correction and approval (2 min)

1. Sign in as the translator; open **Versions**; show the correction panel, feedback and page numbers.
2. Record 1 rework page/1 hour in **Daily record**; show that first-time volume does not change.
3. Upload the corrected PDF; show cycle 2.
4. Sign in as the editor; open the corrected review; approve it.
5. Sign in as the manager; open **Activity monitoring → the activity**; show completed status, estimated total and
   history.

Narration: "Rework reduces only itself; the final approval completes the activity and the manager sees the result."

## Part II — Testing process (≈2.5 minutes)

Show, in this order:

1. **Real usability clip** (mandatory): a participant performing one task with the moderator, consent visible,
   participant code only. State the task, success criteria, observed problem and severity.
2. **Unit test evidence**: `cd backend && mvn test` summary (122 tests, 116 pass, 6 PostgreSQL-profile skips) and
   `cd frontend && npm test` (130 pass). Explain that skipped PostgreSQL tests are intentional and covered by the
   isolated runner.
3. **Acceptance/E2E evidence**: show the isolated Playwright flow / screenshots of the correction loop and the
   `ACCEPTANCE_TEST_REPORT.md` summary.
4. **Analysis**: what passed, what was fixed (US-34, stale E2E locators), what remains (public URL, mock-up link,
   human results). Do not claim a pass for a check that did not run.

## Part III — Back scenes (≈1.5 minutes)

- Show the architecture diagram: React → Spring Security → controllers → services → JPA → PostgreSQL, with private
  review storage and Flyway.
- Show the ERD: users, projects, activities, assignments, work records, estimates, reviews, annotations,
  transfers, edit requests, notifications.
- Show one code snippet: JWT cookie + CSRF, or the review decision transaction.
- Show the sprint history honestly: what was built in each sprint, what changed after QA, and what is still
  planned.
- Each team member states their real role. Do not invent contributions.

## Safe demo data

- Use `EL-2026-001`, `EL-2026-002`, `EL-2026-003` and the Demo portfolio.
- Upload synthetic PDFs only (one page, no client text).
- Do not open real email, browser profile menus, or personal notifications.
- Do not show the demo password or any token in the recording.

## Recovery if the demo state is wrong

- If an activity is already under checking, use another assigned activity or create a fresh draft/activity.
- If the editor queue is empty, sign in as `editor2@easylang.local` and check Sofia's projects.
- If the local app is down, show the pre-captured screenshots and state that the live demo is unavailable; do not
  pretend a live system is running.
