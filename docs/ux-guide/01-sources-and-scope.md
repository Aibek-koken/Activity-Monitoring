# Sources and scope

## Authority

1. User-provided original `Project No 3: Activity Monitoring` text, attached to this conversation. The path named in the research prompt (`docs/requirements/Project3_Activity_Monitoring.txt`) is absent.
2. Latest local workbook `outputs/sprint5-user-stories-2026-11-26/EasyLang_User_Stories_Sprint_5_6_Updated.xlsx`, sheets `main`, `Source Notes`, `Sprint 6 Integration`, `Sprint 4 QA`. The prompt's workbook path is absent. `Source Notes` says US-25 and US-26 were incorporated into US-24; US-36 is local.
3. Current code: `frontend/src/App.tsx`, pages, components, types and API client. `docs/STATE.md` describes integrated work more accurately than older introductions.
4. `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/SPRINT_6_STATUS.md`, `docs/run.md` provide decisions and constraints; code wins where documentation is stale.

## Required story groups

Authentication [US-01–US-02]; translator assignments, daily work and reminders [US-03–US-10]; finish, submission and correction [US-11–US-14, S4-A, S4-B]; editor projects, queue, review and capacity [US-15–US-23]; manager projects, staffing, progress and risk [US-24, US-27–US-36]. [US-25–US-26] are included in [US-24] in the current workbook. Historical local workbook rows S4-C–S4-F describe the already implemented edit-request, notification-history and receipt flows; keep their UI during refactor.

## SPEC-ONLY (optional)

- Activity label can show project number, activity number and name together. Source: “An activity is denoted by the project number and an activity number. Furthermore, it has a name” [SPEC-ONLY (optional); aids US-05].
- Employee initials may supplement a full name. Source: “Employees use initials of up to four letters” [SPEC-ONLY (optional); aids US-29].
- Watched projects and estimate trend may be visual emphasis of existing monitoring data, only if existing API fields support them. Source: “overview of the projects they watch particularly closely” and “see how ... the estimated total develop over time” [SPEC-ONLY (optional); aids US-33–US-34]. Do not add a new watchlist feature in this refactor.

## Exclusions and invariants

No billing, Gantt, HR system, new calendar availability, new permission model, new review lifecycle or invented progress percentage. Unknown is distinct from zero [US-23, US-32–US-33]. The personal translated total is not whole-activity completion [US-06, US-32]. PDF can be marked in-app; DOCX remains download-only [US-17]. Weekly and final versions remain distinct; correction rework is separately counted; one review gets one immutable decision [US-12–US-14, US-17, S4-A, S4-B]. Backend remains authoritative for role and validation [US-01–US-02].
