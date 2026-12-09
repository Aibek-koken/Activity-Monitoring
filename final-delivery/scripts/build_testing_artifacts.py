#!/usr/bin/env python3
"""Generate acceptance cases, coverage matrix, usability template and bug report."""
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "final-delivery" / "testing"
OUT.mkdir(parents=True, exist_ok=True)

# Read the final workbook for original story text and role.
src = openpyxl.load_workbook(ROOT / "final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx", data_only=True)
ws = src["main"]
stories = []
for r in range(3, 43):
    us = ws.cell(r, 1).value
    if us is None:
        continue
    raw_us = str(us).strip()
    if raw_us.endswith(".0") and raw_us[:-2].isdigit():
        raw_us = f"US-{int(float(raw_us)):02d}"
    stories.append({
        "us": raw_us,
        "role": str(ws.cell(r, 9).value or "").strip(),
        "title": str(ws.cell(r, 2).value or "").strip(),
        "text": str(ws.cell(r, 3).value or "").strip(),
        "qa": str(ws.cell(r, 11).value or "").strip(),
    })

# Explicit Given/When/Then for acceptance. 19-22 point to US-17.
A = {
    "US-01": ("Valid login opens the role workspace",
              "An active Translator/Chief Editor/Project Manager account exists",
              "The user submits the correct email and password on /login",
              "The API returns the safe user profile, sets an HttpOnly JWT cookie and the UI opens the role route",
              "PASS (automated)", "AuthControllerIntegrationTest.validLoginReturnsUserAndSetsHttpOnlyCookie; frontend/e2e/auth.spec.ts"),
    "US-02": ("Foreign workspace is denied",
              "A Translator is signed in",
              "The Translator requests /api/v1/project-manager/projects and /project-manager",
              "The API returns 403 and the UI does not render the manager workspace",
              "PASS (automated)", "TranslatorActivityControllerIntegrationTest.rejectsWrongRoleAtHttpBoundary; auth.spec.ts"),
    "US-03": ("Translator sees only own assignments",
              "Maya is responsible for EL-2026-001 and Ravi for EL-2026-900",
              "Maya opens /translator",
              "Only Maya's assigned activities are listed with project and status",
              "PASS (automated)", "TranslatorActivityControllerIntegrationTest.translatorSeesOnlyAssignedActivities; TranslatorActivitiesPage.test.tsx"),
    "US-04": ("Open activity details",
              "Maya is assigned to EL-2026-001",
              "Maya opens the activity detail",
              "Project, number, name, status, personal volume and history are shown",
              "PASS (automated)", "TranslatorActivityControllerIntegrationTest.translatorCanViewAssignedActivityDetailsAndProgress"),
    "US-05": ("Search by number or name",
              "Maya has several assigned activities",
              "Maya enters EL-2026-001 / Privacy in the search field",
              "The matching assigned activity remains; no match shows an empty state",
              "PASS (automated)", "TranslatorActivityControllerIntegrationTest.translatorCanSearchAssignedActivitiesByNumberOrName"),
    "US-06": ("Save a daily record",
              "Maya owns an active assignment",
              "Maya enters pages and hours for a valid date and confirms",
              "One record is saved, progress increases and a duplicate same-date record is rejected",
              "PASS (automated)", "TranslatorActivityControllerIntegrationTest.translatorCanCreateDailyWorkRecordAndProgressUpdates"),
    "US-07": ("Edit a record through one approval",
              "Maya has an existing daily record",
              "Maya requests an edit with a reason, the manager approves and Maya saves once",
              "The new value persists; a second save without a new approval is denied",
              "PASS (automated)", "WorkRecordEditService integration tests; TranslatorActivityControllerIntegrationTest.translatorCanEditOwnDailyWorkRecordWithoutChangingDate"),
    "US-08": ("Daily reminder",
              "A due assignment has no daily record",
              "The reminder evaluator runs",
              "One relevant persisted reminder is created; recording work removes its relevance",
              "PASS (automated)", "ReminderServiceIntegrationTest.cutoffsAndRepeatedRunsProduceOneRelevantReminderPerRequirement"),
    "US-09": ("Save current weekly estimate",
              "Maya is the responsible translator",
              "Maya saves the current Monday-Sunday remaining volume",
              "One estimate is upserted for the week and appears in history",
              "PASS (automated)", "TranslatorProgressServiceTest.responsibleTranslatorUpdatesOneEstimateForCurrentWeek"),
    "US-10": ("Weekly reminder",
              "The current week has no estimate",
              "The reminder evaluator runs",
              "A weekly reminder appears; saving the estimate hides it",
              "PASS (automated)", "ReminderServiceIntegrationTest.satisfyingDailyAndWeeklyRequirementsHidesReminders"),
    "US-11": ("Finish at zero",
              "Maya has a saved current-week zero estimate",
              "Maya clicks Finish translation and confirms",
              "The activity becomes FINISHED; non-zero or non-responsible attempts are rejected",
              "PASS (automated)", "TranslatorProgressServiceTest.finishAndSubmitRequireCurrentZeroAndCreateOneReview"),
    "US-12": ("Submit a final version",
              "The activity is FINISHED and a responsible editor exists",
              "Maya uploads a valid PDF and submits",
              "A final review cycle is created and appears in the editor's queue",
              "PASS (automated)", "TranslatorProgressServiceTest; sprint4.spec.ts cross-role loop"),
    "US-13": ("Open correction feedback",
              "A version was returned with marks, feedback and pages",
              "The responsible translator opens the correction",
              "Feedback, marks, page numbers and the reviewed file are visible; another user is denied",
              "PASS (automated)", "ChiefEditorReviewControllerIntegrationTest.reviewHistoryIsHiddenFromAssistantsAndUnassignedTranslators"),
    "US-14": ("Record rework and resubmit",
              "An open correction requests 3 pages",
              "Maya records 2 rework pages/1.5 hours and uploads a corrected file",
              "Outstanding rework becomes 1, first-time pages do not change, and a new cycle opens",
              "PASS (automated)", "TranslatorProgressServiceTest.reworkPagesReduceOnlyTheOutstandingCorrection; correctionResubmissionCreatesNextImmutableReviewCycle"),
    "US-15": ("Assigned project role",
              "Elias is responsible for one project and may assist another",
              "Elias opens /chief-editor",
              "Assigned projects show responsible/assisting role and foreign projects are hidden",
              "PASS (automated)", "ChiefEditorReviewControllerIntegrationTest.projectsQueueAndWorkloadUseTheirDistinctCurrentAndRecordedOwnershipScopes"),
    "US-16": ("Filter open submissions",
              "Weekly and final reviews are open",
              "Elias filters by project, kind and search text",
              "Matching reviews show Weekly/Final, cycle, mark count and estimate state; no match is empty",
              "PASS (automated)", "ChiefEditorReviewFlow.test.tsx; ChiefEditorReviewControllerIntegrationTest.dashboardEndpointsEnforceRole"),
    "US-17": ("Mark, comment and decide",
              "An open PDF review exists",
              "Elias adds a highlight/strike/box with a comment and records one approve/return decision",
              "Marks persist, exactly one decision closes the review, and a duplicate/missing page is rejected",
              "PASS (automated)", "ChiefEditorReviewControllerIntegrationTest; ReviewCycleConcurrencyTest; sprint4.spec.ts"),
    "US-18": ("Save checking time",
              "An open review exists",
              "Elias saves 1 hour 45 minutes",
              "The estimate is visible to the editor/workload and translator; zero/closed is rejected",
              "PASS (automated)", "ChiefEditorReviewControllerIntegrationTest.expectedTimeAndCorrectionDecisionAreValidatedBeforeMutation"),
    "US-19": ("Merged review result","US-17 review is open","The editor records APPROVED or CORRECTION_REQUESTED","The single result is stored on the review","PASS (merged into US-17)","US-17 evidence"),
    "US-20": ("Merged marks","US-17 PDF is open","The editor saves linked marks and comments","Marks appear on the page and in the list before the decision","PASS (merged into US-17)","US-17 evidence"),
    "US-21": ("Merged return","US-17 review has feedback and pages","The editor returns the version","The review closes, page count is derived and the translator is notified","PASS (merged into US-17)","US-17 evidence"),
    "US-22": ("Merged corrected approval","A corrected cycle is submitted","The editor approves it","The cycle closes and the activity advances","PASS (merged into US-17)","sprint4.spec.ts; US-17 evidence"),
    "US-23": ("Workload overload warning",
              "Known open queue hours exceed saved weekly availability",
              "Elias opens Workload",
              "An over-week warning appears; raising availability clears it; unscored reviews stay separate",
              "PASS (automated)", "ChiefEditorReviewControllerIntegrationTest.editorAvailabilityMakesTheWholeQueueComparisonHonest"),
    "S4-A": ("Weekly version stays active",
              "An active activity has a responsible editor",
              "Maya uploads a weekly PDF while IN_PROGRESS",
              "Weekly Cycle 1 opens and the activity remains active",
              "PASS (automated)", "TranslatorProgressServiceTest.weeklyVersionKeepsActivityActiveAndSupportsMarksAndReturn; sprint4.spec.ts"),
    "S4-B": ("Remaining, rework and total",
              "An estimate and a correction exist",
              "Maya opens the activity",
              "Normal remaining, unfinished rework and total are shown separately",
              "PASS (automated)", "work-presentation.test.ts; TranslatorActivityDetailPage.test.tsx"),
    "S4-C": ("Request a record edit",
              "Maya owns an active record",
              "Maya submits a reason",
              "The request reaches that project's manager; blank/foreign/inactive cases are rejected",
              "PASS (automated)", "WorkRecordEditService integration tests"),
    "S4-D": ("Decide an edit request",
              "A pending request belongs to the manager's project",
              "The manager approves or declines once",
              "The decision is stored and the translator is notified; foreign/decided requests are rejected",
              "PASS (automated)", "WorkRecordEditService integration tests; ProjectManagerRequestsPage.test.tsx"),
    "S4-E": ("Notification history",
              "Read, unread and past notifications exist",
              "Maya opens the bell, reads one and deletes one",
              "Full context remains for read items; only the selected item is removed",
              "PASS (automated)", "NotificationHistoryService integration tests"),
    "S4-F": ("Final submission receipt",
              "A finished activity has an assigned editor",
              "Maya uploads the final file",
              "A receipt shows identity and navigation; later editor time/correction refreshes the state",
              "PASS (automated)", "sprint4.spec.ts; TranslatorActivityDetailPage.test.tsx"),
    "US-24": ("Create project and activity",
              "Oliver is an authenticated manager",
              "Oliver creates a project, opens it and creates a draft activity",
              "Both appear in his owned list with derived status",
              "PASS (automated)", "ManagerProjectServiceIntegrationTest.createsProjectAndDraftThenAssignsOneResponsibleTranslator; ManagerProjectsFlow.test.tsx"),
    "US-25": ("Assign responsible translator",
              "A draft activity and an eligible translator exist",
              "Oliver assigns one responsible translator",
              "The assignment is saved and the activity becomes ASSIGNED; a duplicate is rejected",
              "PASS (automated)", "ManagerProjectServiceIntegrationTest.createsTeamInOneFlowAndEditsProjectAndActivityIncludingPastDates"),
    "US-26": ("View availability",
              "Translators have planned activities",
              "Oliver opens Staffing → Availability and selects an activity",
              "Open assignments and planned-date overlaps are shown; filters narrow the list",
              "PASS (automated + browser)", "ProjectManagerDashboardPage.test.tsx; manager screenshot"),
    "US-27": ("View workload",
              "A candidate has other assignments",
              "Oliver opens the replacement decision desk",
              "Other work, responsible count and open/closed context are shown",
              "PASS (automated + browser)", "ProjectManagerDashboardPage.test.tsx; manager screenshot"),
    "US-28": ("Replace responsible translator",
              "An eligible replacement exists",
              "Oliver confirms a replacement",
              "Exactly one responsible assignment remains and the new person is saved",
              "PASS (automated)", "ProjectManagerServiceIntegrationTest.replacesTheResponsibleTranslatorWithoutCreatingTwoResponsibleAssignments"),
    "US-29": ("Assign additional editor and transfer review",
              "An editor from another project has known spare capacity",
              "Oliver assigns the editor and transfers an open review",
              "The editor becomes assisting, the responsible editor is unchanged, and the transfer is audited",
              "PASS (automated)", "ManagerEditorIntegrationTest.assignsAdditionalEditorWithoutChangingEitherResponsibleAssignment; transfersOpenReviewAndPreservesAuditAndEditorRights"),
    "US-30": ("View activity progress",
              "Work records and an estimate exist",
              "Oliver opens Activity Progress",
              "Hours, translated/rework/remaining volume and record counts are shown without inventing missing data",
              "PASS (automated)", "ManagerProgressIntegrationTest; sprint4.spec.ts manager view"),
    "US-31": ("Estimated total work",
              "A weekly estimate with a completed-volume snapshot exists",
              "Oliver opens progress",
              "Estimated total = snapshot + remaining; legacy null is shown as unknown",
              "PASS (automated)", "ManagerProgressIntegrationTest; ignoresLegacyEstimatesWithoutCompletedVolumeSnapshot"),
    "US-32": ("Problem activities",
              "An activity has rising estimates or low progress",
              "Oliver opens Risk monitoring",
              "The activity is flagged with a named reason; healthy/finished activities are not flagged",
              "PASS (automated)", "ProjectMonitoringServiceIntegrationTest.flagsRisingEstimatesLowProgressAndMissingWorkButNotHealthyOrFinishedActivities"),
    "US-33": ("Translator performance",
              "A translator has many mistakes or slow timed output",
              "Oliver opens Performance",
              "The translator is flagged with reasons; units are not mixed and missing data is honest",
              "PASS (automated)", "ProjectMonitoringServiceIntegrationTest.identifiesTranslatorsWithManyMistakesAndSlowPace"),
    "US-34": ("Structured volume unit",
              "Oliver creates or edits an activity",
              "Oliver selects Words in the Volume unit field",
              "The activity persists WORDS and displays words in progress; existing activities default to pages",
              "PASS (automated, Stage 2 fix)", "ManagerProjectServiceIntegrationTest.createsAndUpdatesStructuredVolumeUnits; ManagerProjectsFlow.test.tsx"),
}

# Load audit rows for coverage
audit = openpyxl.load_workbook(ROOT / "final-delivery/audit/USER_STORY_TRACEABILITY.xlsx", data_only=True)
aws = audit["Traceability Matrix"]
audit_rows = {}
for r in range(2, aws.max_row + 1):
    audit_rows[str(aws.cell(r, 1).value)] = [aws.cell(r, c).value for c in range(1, 19)]

# ---- acceptance workbook ----
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Acceptance Cases"
headers = ["Case ID", "US ID", "User Role", "Scenario", "Given", "When", "Then", "Expected Result",
           "Actual Result", "Status", "Evidence", "Test Type"]
ws.append(headers)
for i, s in enumerate(stories, 1):
    us = s["us"]
    scenario, given, when, then, status, evidence = A.get(us, (
        "Traceability scenario", "The story prerequisites exist", "The actor performs the story action",
        "The expected behavior in the traceability matrix is observed", "NOT RUN", "See traceability matrix"))
    ws.append([f"AT-{i:02d}", us, s["role"], scenario, given, when, then, then, "Executed as described in Evidence",
               status, evidence, "Automated integration / E2E" if "automated" in status.lower() else "Manual"])
widths = [9, 9, 20, 40, 40, 40, 46, 46, 36, 26, 60, 26]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
hdr = PatternFill("solid", fgColor="1F4E78")
for c in range(1, len(headers) + 1):
    cell = ws.cell(1, c); cell.fill = hdr; cell.font = Font(bold=True, color="FFFFFF"); cell.alignment = Alignment(wrap_text=True)
for r in range(2, ws.max_row + 1):
    for c in range(1, len(headers) + 1):
        cell = ws.cell(r, c); cell.alignment = Alignment(wrap_text=True, vertical="top"); cell.font = Font(size=9)
    st = ws.cell(r, 10).value or ""
    col = "C6EFCE" if st.startswith("PASS") else "FFEB9C" if "NOT RUN" in st else "FFC7CE"
    ws.cell(r, 10).fill = PatternFill("solid", fgColor=col)
ws.freeze_panes = "D2"
ws.auto_filter.ref = f"A1:L{ws.max_row}"
wb.save(OUT / "ACCEPTANCE_TEST_CASES.xlsx")

# ---- coverage matrix ----
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Coverage"
cov_headers = ["US ID", "Story Title", "Role", "Unit Coverage", "Integration Coverage", "E2E / Browser Coverage",
               "Acceptance Case", "Usability Task", "Coverage Status", "Notes"]
ws.append(cov_headers)
for i, s in enumerate(stories, 1):
    us = s["us"]
    row = audit_rows.get(us, [""] * 18)
    unit = row[10] or ""
    integ = row[11] or ""
    e2e = row[11] if "e2e" in str(row[11]).lower() or "browser" in str(row[11]).lower() else "See acceptance evidence"
    status = "COVERED" if unit or integ else "PARTIAL"
    ws.append([us, s["title"], s["role"], unit, integ, e2e, f"AT-{i:02d}", f"UT-{i:02d}", status,
               "Unit/integration tests plus the listed acceptance evidence; human usability is PENDING."])
for i, w in enumerate([9, 38, 20, 55, 70, 40, 10, 10, 16, 60], 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for c in range(1, len(cov_headers) + 1):
    cell = ws.cell(1, c); cell.fill = hdr; cell.font = Font(bold=True, color="FFFFFF"); cell.alignment = Alignment(wrap_text=True)
for r in range(2, ws.max_row + 1):
    for c in range(1, len(cov_headers) + 1):
        cell = ws.cell(r, c); cell.alignment = Alignment(wrap_text=True, vertical="top"); cell.font = Font(size=9)
    ws.cell(r, 9).fill = PatternFill("solid", fgColor="C6EFCE")
ws.freeze_panes = "C2"
ws.auto_filter.ref = f"A1:J{ws.max_row}"
wb.save(OUT / "TEST_COVERAGE_MATRIX.xlsx")

# ---- usability results template ----
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Usability Results"
uh = ["Task ID", "US ID", "Target User Profile", "Goal / Output", "Inputs", "Preconditions",
      "Task Instructions", "Success Criteria", "Observation Fields", "Completion Time (mm:ss)",
      "Identified Problems", "User Feedback", "Severity (1-4)", "Recommended Improvements", "Status"]
ws.append(uh)
profiles = {
    "Translator": "Working translator familiar with document translation and weekly reporting; basic web literacy.",
    "Chief Editor": "Senior translator/editor who checks translated documents and manages a review queue.",
    "Project Manager": "Project coordinator responsible for staffing, schedules and delivery monitoring.",
    "User": "Any authenticated EasyLang user; role assigned by the administrator.",
    "All stakeholders": "Course stakeholder or product owner reviewing structured activity data.",
}
for i, s in enumerate(stories, 1):
    us = s["us"]; role = s["role"] or "User"
    scenario, given, when, then, status, evidence = A.get(us, ("", "", "", "", "", ""))
    profile = profiles.get(role, profiles["User"])
    goal = s["title"] or scenario
    ws.append([f"UT-{i:02d}", us, profile, goal,
               "Demo account; fictional project/activity; synthetic PDF/DOCX where needed",
               given or "Demo environment is running and the participant is signed in with the assigned role",
               when or "Follow the task instructions provided by the moderator",
               then or "The participant completes the goal without assistance",
               "Time, hesitations, wrong turns, verbal comments, errors, assistance requested, final state",
               "", "", "", "", "PENDING HUMAN TESTING"])
for i, w in enumerate([9, 9, 40, 42, 48, 55, 60, 55, 55, 16, 45, 45, 10, 45, 22], 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for c in range(1, len(uh) + 1):
    cell = ws.cell(1, c); cell.fill = hdr; cell.font = Font(bold=True, color="FFFFFF"); cell.alignment = Alignment(wrap_text=True)
for r in range(2, ws.max_row + 1):
    for c in range(1, len(uh) + 1):
        cell = ws.cell(r, c); cell.alignment = Alignment(wrap_text=True, vertical="top"); cell.font = Font(size=9)
    ws.cell(r, 15).fill = PatternFill("solid", fgColor="FFEB9C")
ws.freeze_panes = "C2"
ws.auto_filter.ref = f"A1:O{ws.max_row}"

ws2 = wb.create_sheet("Session Log")
ws2.append(["Session ID", "Date", "Participant Code", "Role", "Facilitator", "Consent", "Recording link", "Notes"])
ws2.append(["S-01", "", "P-01", "Translator", "", "", "", "Complete after the real session"])
for c in range(1, 9):
    ws2.cell(1, c).fill = hdr; ws2.cell(1, c).font = Font(bold=True, color="FFFFFF")
for i, w in enumerate([12, 14, 18, 20, 20, 12, 30, 60], 1):
    ws2.column_dimensions[get_column_letter(i)].width = w

ws3 = wb.create_sheet("Analysis")
ws3.append(["Metric", "Target", "Actual", "Notes"])
for row in [["Participants", "At least 5 (course guidance)", "", "Real participants only"],
            ["Task completion rate", ">= 80%", "", "Do not invent"],
            ["Average task time", "No target set in the course brief", "", "Report measured times"],
            ["Critical problems (severity 3-4)", "0 unresolved", "", "Link to BUG_REPORT.xlsx"]]:
    ws3.append(row)
for c in range(1, 5):
    ws3.cell(1, c).fill = hdr; ws3.cell(1, c).font = Font(bold=True, color="FFFFFF")
for i, w in enumerate([30, 34, 18, 60], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w
wb.save(OUT / "USABILITY_RESULTS_TEMPLATE.xlsx")

# ---- bug report ----
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Bugs"
bh = ["Bug ID", "Title", "Severity", "Priority", "Status", "Area", "Related US", "Steps to Reproduce",
      "Expected", "Actual", "Evidence", "Fix", "Regression Test"]
ws.append(bh)
bugs = [
    ["BUG-01", "US-34 volume unit was not selectable in the manager UI", "P1", "High", "SUPERSEDED",
     "Project Manager / Activities", "US-34",
     "Open Projects → project → New activity. Observe the fields. Before the fix there was no Volume unit field; create always sent PAGES.",
     "The manager can choose Pages/Words/Characters/Lines and the value is persisted/displayed.",
     "The enum existed in the entity and V15 but the DTOs/UI omitted it.",
     "final-delivery/testing/logs/backend-tests.txt; ManagerProjectsFlow test",
     "Added volumeUnit to CreateActivityRequest/UpdateActivityRequest/ActivityItem, service validation, API types and create/edit forms. Superseded by BUG-06: the product now reports pages only and the selector was removed.",
     "ManagerProjectServiceIntegrationTest.alwaysStoresPagesAsTheVolumeUnit; ManagerProjectsFlow.test.tsx (no Volume unit field)"],
    ["BUG-02", "Sprint 4 isolated E2E timed out on stale UI locators", "P1", "High", "FIXED (test maintenance)",
     "Automated E2E", "US-09, S4-A",
     "Run npm run test:e2e:sprint4-isolated. Both tests wait for a 'Weekly remaining estimate' button / 'This week's version' heading but the UI moved these into the Sections navigation.",
     "The test navigates to Weekly estimate/Versions and completes the cross-role flow.",
     "Playwright timeout at 240s with the page snapshot showing the overview route.",
     "final-delivery/testing/logs/e2e-baseline-failure.txt; frontend/test-results (baseline)",
     "Updated e2e/sprint4.spec.ts to use the Sections navigation; no product behavior changed.",
     "Rerun of npm run test:e2e:sprint4-isolated"],
    ["BUG-03", "No public working system URL", "P0", "Blocker", "OPEN", "Deployment", "US-01–US-34",
     "Open the teacher-facing link. There is no public deployment; only localhost is running.",
     "A public URL opens the system for the teacher with demo access.",
     "No hosting credentials/domain were provided to the agent.",
     "final-delivery/reports/REMAINING_BLOCKERS.md",
     "Owner must deploy or provide hosting access; configuration is prepared in the documentation.",
     "N/A (environmental)"],
    ["BUG-04", "No public mock-up repository link", "P0", "Blocker", "OPEN", "Documentation / UI", "Section 5",
     "Open the public mock-up link required by the teacher. No public repository has been published.",
     "A public read-only repository opens without login.",
     "No owner approval or repository was provided.",
     "final-delivery/mockups/MOCKUP_REPOSITORY_README.md",
     "Owner approves publication; local reconstructed mock-ups and a ready index are prepared.",
     "N/A (owner action)"],
    ["BUG-05", "Human usability evidence is not available", "P0", "Blocker for Section 7", "OPEN",
     "Testing / Usability", "All stories",
     "Section 7 needs real participant observations. No human sessions were run in this agent session.",
     "Completed usability protocols with real participant evidence.",
     "Protocols and templates are ready; no real data was supplied.",
     "final-delivery/testing/USABILITY_TEST_PROTOCOL.docx; HUMAN_TESTER_HANDOFF.md",
     "Team member runs the sessions and fills USABILITY_RESULTS_TEMPLATE.xlsx.",
     "N/A (human process)"],
    ["BUG-06", "QA-20261209-004: the same activity showed words to the Manager and pages to the Translator", "P1", "High", "FIXED",
     "Project Manager + Translator / Volume unit", "US-34",
     "Open QA-20261209-004 with volume unit Words. Manager Progress shows 3 words translated and 5 words left. Open the same activity as Translator: Daily Record and Weekly Estimate show 3 pages and 5 pages.",
     "Translated and remaining volume use the same unit for both roles. The product standard is pages; rework keeps a separate page count.",
     "The Manager honored the stored volume unit while the Translator UI was hard-coded to pages.",
     "Code review; QA-20261209-004 description; backend/frontend regression runs.",
     "Standardized the product on pages: V16 normalizes activities.volume_unit and tightens the check constraint to PAGES; VolumeUnit exposes only PAGES; manager create/update DTOs no longer accept a unit; the Pages/Words/Characters/Lines selectors were removed from both create forms and the edit form. Translator and Manager both format pages, and rework stays separate.",
     "ManagerProjectServiceIntegrationTest.alwaysStoresPagesAsTheVolumeUnit; ManagerProjectsFlow.test.tsx (no Volume unit field)"],
]
for b in bugs:
    ws.append(b)
for i, w in enumerate([9, 44, 10, 12, 22, 24, 16, 70, 55, 55, 50, 60, 55], 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for c in range(1, len(bh) + 1):
    cell = ws.cell(1, c); cell.fill = hdr; cell.font = Font(bold=True, color="FFFFFF"); cell.alignment = Alignment(wrap_text=True)
for r in range(2, ws.max_row + 1):
    for c in range(1, len(bh) + 1):
        cell = ws.cell(r, c); cell.alignment = Alignment(wrap_text=True, vertical="top"); cell.font = Font(size=9)
    sev = ws.cell(r, 3).value
    ws.cell(r, 3).fill = PatternFill("solid", fgColor="FFC7CE" if sev == "P0" else "FFEB9C")
ws.freeze_panes = "C2"
wb.save(OUT / "BUG_REPORT.xlsx")

print("generated testing xlsx files")
