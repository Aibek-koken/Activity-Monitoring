# Backstage Materials — Design, Coding, Testing, Maintenance

The video's Part III should show how the team worked, not a polished marketing story. Use the real names and
roles supplied by the team; the table below is a placeholder because the agent must not invent contributions.

## Team roles

| Team member | Real role in the project | What they actually did (team fills this) |
| --- | --- | --- |
| <name> | Project Manager / documentation | <fill> |
| <name> | Backend developer | <fill> |
| <name> | Frontend developer | <fill> |
| <name> | Tester / QA | <fill> |
| <name> | Video / usability coordinator | <fill> |

## Design story

- The product is organized around three roles: Translator, Chief Editor, Project Manager.
- The visual system uses a white canvas with role-specific context bars; the Project Manager keeps a portfolio
  sidebar. Status colours are semantic, not decorative.
- The review workbench connects the PDF, marks, comments, checking time and one decision. DOCX was deliberately
  kept download-only rather than faking an in-browser preview.
- The manager dashboard is risk-first: server-authored reasons, not a generic chart.

## Coding story

- Java 17 / Spring Boot 3.5 layered monolith; React 19 / TypeScript SPA.
- Security decisions: JWT in HttpOnly cookie, CSRF double-submit, server-side role checks, private document
  storage, BCrypt 12.
- Persistence decisions: Flyway V1–V15, one responsible translator per activity, one open review per activity,
  immutable cycles, row locks and dedupe keys.
- The Stage 2 fix standardized volume reporting on pages across Manager and Translator (US-34), with backend and frontend tests.
- The Stage 2 E2E maintenance updated stale locators after the UX refactor; the failure logs were retained.

## Testing story

- Unit: 122 backend tests (116 pass, 6 PostgreSQL-profile skips) and 130 frontend tests.
- Integration: controllers/services/repositories/security/PostgreSQL/Flyway/storage.
- Acceptance: Given/When/Then per story, with actual results and evidence.
- E2E: disposable PostgreSQL + private document root + Playwright cross-role loop.
- Usability: real participant sessions, recorded separately; the protocol and observation sheet are ready.

## Maintenance story

The three planned activities are in Section 8 of the final report:

1. Coordinated database + private document backup/restore and orphan reconciliation.
2. Monthly security/dependency updates with the full regression gate.
3. Feedback-driven usability improvements and next-release scope.

These are plans, not implemented features. Do not present future work as current functionality.

## Sprint history (for an honest timeline)

Use the repository's `docs/STATE.md` and sprint reports. The high-level arc is:

- Sprint 1: login, cookie JWT, CSRF, roles, protected workspaces.
- Sprint 2: assigned activities, details, daily records, history, edit approval.
- Sprint 3: weekly estimates, reminders, Finish, submission and review cycle 1.
- Sprint 4: weekly/final versions, PDF review and marks, correction pages/rework, editor workload.
- Sprint 5–6 increments: manager projects/activities, staffing/replacement, additional editors/review transfer,
  progress, estimated total work, risk/performance monitoring, pages-only volume reporting.
- Final delivery: audit, US-34 fix, tests, diagrams, documentation, usability/video handoff.

Do not claim a sprint delivered something that is not in the repository or was later reverted. Mention the
known limitations from `REMAINING_BLOCKERS.md` on camera if relevant.

## B-roll ideas

- Terminal: `mvn test`, `npm test`, isolated runner summary (blur any personal path if needed).
- Browser: daily record confirmation, PDF highlight, return with pages, correction panel, manager risk view.
- Diagrams: architecture and ERD; point to the layers and the immutable review tables.
- Whiteboard/notes: a simple three-role flow, not a fake design meeting.
- Real usability session clip with participant code only.
