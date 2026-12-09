# Remaining Blockers — EasyLang Final Delivery

Date: 2026-12-08
Status vocabulary: OPEN / OWNER ACTION / TEAM ACTION / RESOLVED

## P0 — blocks a complete teacher-facing submission

| ID | Blocker | Why it matters | Owner | Status |
| --- | --- | --- | --- | --- |
| B-01 | **No public working system URL.** Only localhost is running. | Section 6 requires a working-system link; localhost is not a public link. The teacher cannot open it. | Owner/Aibek: deploy to a hosting provider or provide a reachable URL and credentials. | OPEN |
| B-02 | **No public mock-up repository link.** The local gallery is ready at `mockups/repository/`, but it is not published. | Section 5 requires a public link to the mock-up repository. | Owner: approve publication and push to a public GitHub repository; verify from a private browser. | OPEN |
| B-03 | **No real human usability results.** Protocol and template are ready; no participant sessions were run by the agent. | Section 7 must include real observations, problems and analysis; the video must demonstrate the real process. | Team: recruit ≥5 participants across profiles, run the protocol, fill `USABILITY_RESULTS_TEMPLATE.xlsx`, update Section 7.6 and the video. | TEAM ACTION |

## P1 — important but can be declared as a limitation

| ID | Blocker | Impact | Action | Status |
| --- | --- | --- | --- | --- |
| B-04 | Practice Group / exact PDF filename not confirmed. | The teacher template requires the group number. The package uses `Project 3 documentation - 01P.pdf` based on course file naming. | Confirm and rename before Moodle upload. | OWNER ACTION |
| B-05 | PDF embeds Liberation Serif (metric-compatible) instead of Times New Roman. | The DOCX uses Times New Roman 12 pt; LibreOffice substituted on macOS. | If the course checks the embedded font name, export the DOCX to PDF from Microsoft Word, or provide a converter that embeds Times New Roman. | OWNER ACTION |
| B-06 | Isolated Playwright E2E: flow 1 passes, flow 2 (weekly version → marks → rework → finish → final approval) remains red/flaky at a UI timing/state assertion. | A red E2E run weakens the testing evidence. | Stabilize flow 2 (or split it into smaller independent tests); keep the failure log and report it honestly. Passing integration/acceptance and the read-only smoke are the current evidence. | TEAM ACTION |
| B-07 | The video is not recorded. | Presentation is 30% of the grade. | Video team: record the three parts, real usability clip, English ≤15 min, YouTube upload. | TEAM ACTION |

## P2 — documented product limitations (not blockers)

- DOCX is download-only; in-app marks are PDF-only.
- Rework/correction pages are page-based even for non-page volume units.
- Chief Editor closed history is direct-URL only, not a browsable archive.
- Availability is derived from planned dates, not a time-off calendar.
- No object storage, retention or orphan reconciliation for review files.
- No production load, penetration or availability test; no SLA claimed.
- The 2026-12-09 merge includes PR #6 and the US-30 branch. Screenshots and the review-draft PDF should be refreshed against the merged build before submission.

## What is already done to reduce the blockers

- Local run instructions and demo accounts are in the report and handoff files.
- Local publish-ready mock-up gallery with HTML index and screenshots exists.
- Usability protocol, observation template, session log, severity scale and tester handoff exist.
- Video scenario, technical facts, demo matrix, testing evidence index and backstage materials exist.
- The documentation PDF is within 20 MB and has all eight sections.

## Recommended order for the owner

1. Confirm the group/project and PDF filename.
2. Deploy the working system (or agree on a local demonstration with the teacher).
3. Publish the mock-up repository and verify the link.
4. Run the usability sessions and fill the results.
5. Record/upload the video.
6. Re-export the PDF after the results are added and Aidos's findings are closed.
7. Submit both Moodle assignments before the deadline.
