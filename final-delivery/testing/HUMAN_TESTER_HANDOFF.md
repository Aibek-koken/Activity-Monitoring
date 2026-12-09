# Human Tester Handoff — EasyLang Usability Testing

Date: 2026-12-08
Owner: project team (real sessions must be run by a team member, not by the AI agent)
Status: **READY FOR REAL SESSIONS — RESULTS PENDING**

## 1. What is ready

| File | Purpose |
| --- | --- |
| `USABILITY_TEST_PROTOCOL.docx` | Moderator script, consent text, 40 task protocols (36 unique stories + 4 merged IDs), severity scale and evidence checklist. |
| `USABILITY_RESULTS_TEMPLATE.xlsx` | One row per task (`UT-01`…`UT-40`) plus Session Log and Analysis sheets. |
| `../testing/ACCEPTANCE_TEST_CASES.xlsx` | The same stories in Given/When/Then form, useful when a participant asks what “success” means. |
| `../testing/BUG_REPORT.xlsx` | Add severity 3–4 usability findings here. |
| `HUMAN_TESTER_HANDOFF.md` (this file) | Operating instructions. |

No participant names, times, success rates or feedback exist in these files yet. Do not copy an example value
into a results cell; leave it blank until a real session produces it.

## 2. Environment

1. Start Docker Desktop and the database:
   ```bash
   cd "/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj"
   docker compose up -d --wait
   ```
2. Start the API:
   ```bash
   cd backend && mvn spring-boot:run
   ```
3. Start the web app:
   ```bash
   cd frontend && npm run dev
   ```
4. Verify `http://localhost:8080/actuator/health` returns `{"status":"UP"}` and `http://localhost:5173` loads.
5. Use a clean browser profile at 1280×900 for desktop tasks. For the responsive check, use 390×844 once.

If the owner provides a public URL, use that instead and record the URL in the session log. Localhost is not a
substitute for the teacher-facing public link.

## 3. Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Translator | `translator@easylang.local` | `Demo123!` |
| Chief Editor | `editor@easylang.local` | `Demo123!` |
| Alternate Chief Editor | `editor2@easylang.local` | `Demo123!` |
| Project Manager | `manager@easylang.local` | `Demo123!` |

These are fictional demo accounts. Do not use a real client email or document. The local demo portfolio contains
fictional projects such as `Central Asia Legal Portal`, `Retail Launch Localization` and `Healthcare Support
Localization`.

## 4. Suggested session plan (≈75 minutes per participant)

| Segment | Time | What to do |
| --- | --- | --- |
| Welcome + consent | 5 min | Read the consent script; start recording. |
| Translator tasks | 25 min | UT-03…UT-14, S4-A…S4-F (use EL-2026-001/002). |
| Chief Editor tasks | 20 min | UT-15…UT-23 (open queue, PDF marks, estimate, decision). |
| Project Manager tasks | 20 min | UT-24…UT-34 (projects, staffing, progress, monitoring). |
| Debrief | 5 min | Three debrief questions; stop recording. |

A participant only needs to do the tasks for their profile. If you need one participant to cover all roles, give
them the role-specific accounts and split the session into two sittings.

## 5. Running one task

1. Open the task row in `USABILITY_RESULTS_TEMPLATE.xlsx` and read the instruction from the protocol.
2. Confirm the preconditions are true in the UI (for example, the activity exists and is assigned).
3. Start the timer and say: “Please read the task aloud and complete it. Think aloud.”
4. Do not point, click or explain. If blocked for 60 seconds, record the problem and give the minimum hint.
5. Stop the timer when the goal state is visible (or when the participant gives up).
6. Fill: Completion Time, Identified Problems, User Feedback, Severity, Recommended Improvements, Status
   (`PASS`, `PARTIAL`, `FAIL`, or `BLOCKED`).
7. If the participant found a real defect, add it to `BUG_REPORT.xlsx` with the task ID and a screenshot path.

## 6. What counts as success

- The participant reaches the goal state without help.
- The state survives a page refresh or is visibly persisted (for example, a daily record appears in history).
- The participant can explain what they just did in their own words.

Do not mark PASS just because the page loaded. Do not mark PASS because the moderator completed the action.
Do not mark PASS for a task the participant never attempted.

## 7. Privacy and evidence

- Store consent forms and recordings outside Git, in the team's private drive.
- Use participant codes (`P-01`, `P-02`, …) in every file and in the video.
- Do not show real names, emails, client documents or browser profiles in the recording.
- Blur or avoid the browser profile menu and any notification pop-ups that reveal personal data.
- Keep the demo password out of the final video and public repository.

## 8. Returning the results

Send the completed `USABILITY_RESULTS_TEMPLATE.xlsx`, the Session Log and 3–5 selected screenshots/clips to the
documentation owner. The documentation owner will:

1. Replace the PENDING HUMAN TESTING block in Section 7 of the final report.
2. Add the real analysis (completion rate, average time, severity counts) without inventing values.
3. Add confirmed usability defects to `BUG_REPORT.xlsx`.
4. Update the video team's testing evidence index.

## 9. Known limitations to mention honestly

- DOCX reviews are download-only; in-app marks are PDF-only.
- Rework/correction pages are page-based even if an activity uses words/characters/lines.
- Availability is derived from planned dates, not a time-off calendar.
- The public deployment and public mock-up repository are still owner actions.

These are product limitations, not usability-test failures. Record them if a participant notices them, but do
not present them as new defects.
