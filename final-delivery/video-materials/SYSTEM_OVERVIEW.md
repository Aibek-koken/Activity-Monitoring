# EasyLang System Overview — Video Team Brief

Date: 2026-12-08
Product: **EasyLang Activity Monitoring** (course project: Activity Monitoring, Project 3)
Repository: https://github.com/Aibek-koken/Activity-Monitoring
Verified commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix

## The problem

Translation houses coordinate three roles: translators produce documents, Chief Editors check them, and Project
Managers plan work and monitor delivery. When daily volume, remaining estimates, document versions and correction
feedback live in spreadsheets and email, nobody has a reliable current picture. A Project Manager cannot see who is
overloaded; a Chief Editor cannot prove which version was checked; a translator cannot map feedback to the exact
pages that must be redone.

## The solution

EasyLang is a secure full-stack activity-monitoring system. It combines assigned activities, daily work records,
weekly remaining estimates, PDF/DOCX version submission, in-app PDF review with linked marks and comments,
correction/rework cycles, and manager staffing/progress/risk monitoring.

## Three roles, one workflow

1. **Project Manager** creates a project and an activity, sets planned dates and a volume unit, assigns one
   responsible translator and optional supporting translators, and assigns the Chief Editor.
2. **Translator** records daily pages/hours, saves the weekly remaining estimate, finishes at zero, and submits a
   weekly or final PDF/DOCX.
3. **Chief Editor** finds the version in the assigned queue, checks the PDF with highlight/strike/box marks, saves
   checking time, and approves or returns it with feedback and exact pages to redo.
4. **Translator** reads the correction, records rework separately, uploads the corrected version, and the Chief
   Editor approves cycle 2. The Project Manager sees the final status and progress.

## What makes it credible

- Server-side Spring Security with a JWT HttpOnly cookie, CSRF protection and role boundaries.
- Immutable review cycles with document SHA-256 and private filesystem storage.
- A real PDF.js review workbench, not a fake image of a document.
- Honest numbers: remaining vs rework vs total; unknown is not zero; rework is not added to first-time output.
- PostgreSQL + Flyway V1–V15, transactional decisions and row locks.
- 122 backend tests, 130 frontend tests, isolated PostgreSQL/Playwright cross-role acceptance.
- Known limitations are stated openly: DOCX is download-only, rework is page-based, no public deployment yet.

## Suggested 15-minute structure

| Time | Part | Content |
| --- | --- | --- |
| 0:00–1:30 | Opening | Problem, users, one-sentence solution, team roles (real names only). |
| 1:30–4:00 | Project Manager | Create project/activity, planned dates, volume unit, assign team/editor, command center risk view. |
| 4:00–7:30 | Translator | Assigned list, daily record, weekly estimate, finish, submit final PDF, receipt. |
| 7:30–10:00 | Chief Editor | Queue filter, PDF marks/comments, expected time, return with pages; cycle 2 approval. |
| 10:00–11:00 | Manager view | Activity progress, estimated total, risk/performance, edit request decision. |
| 11:00–13:30 | Testing | Real usability clip (mandatory), unit test evidence, acceptance/E2E evidence and analysis. |
| 13:30–15:00 | Back scenes / close | Architecture, ERD, code, sprint history, roles, limitations, future work. |

Part II must show the **real usability test process**; an AI or Playwright run is not a substitute. Part III should
show how the team designed, coded and maintained the project, with honest role contributions.

## YouTube metadata template

**Title:** `Project 3 - Activity Monitoring (EasyLang) - <PRACTICE GROUP>` (replace the group with the confirmed
course group; the teacher example is `Project 1 - Student Attendance System - 03P`).

**Description:**
```
EasyLang Activity Monitoring is a full-stack system for translation houses.
It helps Translators record daily work and submit versions, Chief Editors review PDFs with linked marks and
corrections, and Project Managers staff activities and monitor progress and risk.

Main features: secure role-based login; assigned activities; daily records; weekly estimates; reminders;
weekly/final PDF-DOCX submission; in-app PDF review; correction and rework cycles; manager staffing, progress,
estimated total work, risk and performance monitoring.

Technologies: Java 17, Spring Boot 3.5, Spring Security, PostgreSQL 17, Flyway, React 19, TypeScript,
Vite, PDF.js, Playwright, Vitest, JUnit 5.

Team: <real names and real roles only>
Course: CSS 342, Project 3, Practice group <confirmed group>
```
Do not claim a team member did work they did not do. Fill the team list from the team's own records.

## Status honest notes for narration

- Human usability results: **PENDING HUMAN TESTING** at the time of this package; the video team must record real
  sessions, not read the prepared protocol as if it were a result.
- Public deployment: **not available**; demonstrate the local system or the owner-provided URL.
- Public mock-up repository: **not published**; do not show a fake link.
- DOCX and non-page rework limitations: state them if the demo touches those areas.
