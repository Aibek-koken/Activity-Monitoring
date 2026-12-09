#!/usr/bin/env python3
"""Build the final EasyLang documentation DOCX and PDF."""
from pathlib import Path
import subprocess, re, shutil, os, json
import openpyxl
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = Path(__file__).resolve().parents[2]
FD = ROOT / "final-delivery"
OUT = FD / "documentation"
OUT.mkdir(parents=True, exist_ok=True)
DIAG = FD / "diagrams"
SHOTS = FD / "testing" / "screenshots"
LOGS = FD / "testing" / "logs"

# ---------------------------------------------------------------- data
src = openpyxl.load_workbook(FD / "inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx", data_only=True)
ws = src["main"]
stories = []
for r in range(3, 43):
    us = ws.cell(r, 1).value
    if not us:
        continue
    raw_us = str(us).strip()
    if raw_us.endswith(".0") and raw_us[:-2].isdigit():
        raw_us = f"US-{int(float(raw_us)):02d}"
    stories.append({
        "us": raw_us,
        "title": str(ws.cell(r, 2).value or "").strip(),
        "text": str(ws.cell(r, 3).value or "").strip(),
        "role": str(ws.cell(r, 9).value or "User").strip(),
        "qa": str(ws.cell(r, 11).value or "").strip(),
    })
roles_order = ["Translator", "Chief Editor", "Project Manager", "User", "All stakeholders"]

problems = {
    "US-01": "Without a single sign-in boundary, role workspaces cannot be protected and every screen would need its own ad-hoc check.",
    "US-02": "A shared URL space makes it easy for one role to reach another role's data unless the server and the client both enforce the role.",
    "US-03": "Translators currently have no single authoritative list of the work assigned to them, so work can be missed or duplicated.",
    "US-04": "A list alone does not show the project, current progress and personal history needed before recording work.",
    "US-05": "As the number of activities grows, scanning the whole list becomes slow and error-prone.",
    "US-06": "Daily translated volume is not captured in a structured way, so the manager cannot see progress or working time.",
    "US-07": "Paper or spreadsheet corrections are not auditable and can silently rewrite reported work.",
    "US-08": "Translators forget to report daily work when there is no timely, contextual prompt.",
    "US-09": "Without a weekly remaining estimate, expected total work and completion cannot be compared honestly.",
    "US-10": "A missing weekly estimate is easy to overlook, especially at the end of a busy week.",
    "US-11": "An activity can remain open after the remaining volume reaches zero, blocking the final review.",
    "US-12": "Translated files are exchanged outside the system, so the editor has no reliable queue or version identity.",
    "US-13": "Feedback spread across email and documents is hard to map to the exact submitted version and pages.",
    "US-14": "Correction work is mixed with first-time translation, inflating volume and hiding rework effort.",
    "US-15": "Editors cannot tell which projects they own and which they only support, so accountability is unclear.",
    "US-16": "A long cross-project queue hides the version that needs attention now.",
    "US-17": "Reviewing outside the system loses the link between a mark, a comment and the final decision.",
    "US-18": "Without a checking-time estimate, the editor cannot plan the week or compare workload with capacity.",
    "US-19": "A review without a stored result leaves the version in an ambiguous state.",
    "US-20": "Mistakes recorded only in conversation cannot be traced to the document or corrected reliably.",
    "US-21": "A correction request without clear feedback and page scope causes repeated, unfocused rework.",
    "US-22": "A corrected version needs the same controlled decision path as the first version.",
    "US-23": "Editors accept work without seeing whether the whole open queue exceeds their weekly availability.",
    "S4-A": "Waiting for Finish before any review delays feedback and prevents weekly quality control.",
    "S4-B": "Mixing remaining translation and unfinished rework hides the real amount of correction work.",
    "S4-C": "Letting translators rewrite old records without a reason destroys the audit trail.",
    "S4-D": "Managers need a controlled, one-time decision so a correction cannot be reused indefinitely.",
    "S4-E": "Notifications disappear after being read, so translators lose the context and destination of a request.",
    "S4-F": "After final submission the translator cannot see whether the file arrived or what the editor is doing.",
    "US-24": "Projects and activities are tracked in separate files, so the manager cannot see a coherent portfolio.",
    "US-25": "An activity without a named responsible translator has no owner for progress or correction.",
    "US-26": "Assigning a translator without seeing current commitments creates schedule conflicts.",
    "US-27": "A name and a count do not show what else a translator is working on or how close they are to the quota.",
    "US-28": "When a translator leaves or is overloaded, the activity stalls unless responsibility can be transferred safely.",
    "US-29": "A single overloaded editor becomes a bottleneck when checking work cannot be shared.",
    "US-30": "Managers see a status label but not the hours, translated volume and remaining volume behind it.",
    "US-31": "Without an estimated total, actual progress has no meaningful denominator.",
    "US-32": "Problems are discovered at the deadline because rising estimates and low progress are not surfaced.",
    "US-33": "Managers cannot identify translators who repeatedly need corrections or work far below the team pace.",
    "US-34": "Showing words to the Manager and pages to the Translator for the same activity makes reports inconsistent.",
}

functional = [
 ("FR-01","Authenticate an active user with email and password and reject invalid credentials with a generic message.","US-01"),
 ("FR-02","Issue a signed JWT in an HttpOnly, SameSite=Lax cookie and clear it on logout.","US-01, US-02"),
 ("FR-03","Enforce Translator, Chief Editor and Project Manager boundaries on both API and client routes.","US-02"),
 ("FR-04","List only activities assigned to the signed-in translator, with project, role, status and personal progress.","US-03, US-04, US-05"),
 ("FR-05","Create and update daily work records with date, translated volume, optional hours and rework pages.","US-06, US-14"),
 ("FR-06","Require a manager-approved, single-use request before an existing daily record can be edited.","US-07, S4-C, S4-D"),
 ("FR-07","Evaluate daily and weekly reminders, persist one relevant notification and hide it when satisfied.","US-08, US-10"),
 ("FR-08","Upsert one weekly remaining estimate per responsible translator and activity.","US-09, S4-B"),
 ("FR-09","Allow Finish only with the current week's zero estimate and responsible ownership.","US-11"),
 ("FR-10","Accept weekly and final PDF/DOCX versions, validate bytes and create an immutable review cycle.","US-12, S4-A, S4-F"),
 ("FR-11","Keep every prior review cycle, document hash and feedback readable and immutable.","US-12, US-13, US-14, US-17"),
 ("FR-12","Record correction feedback, exact pages/ranges and a derived rework count.","US-13, US-14, US-21"),
 ("FR-13","List assigned projects with responsible/assisting role and project review context.","US-15"),
 ("FR-14","Filter the open review queue by project, version kind and text.","US-16"),
 ("FR-15","Render PDF pages, text selection, highlight/strike marks and box marks with linked comments.","US-17, US-20"),
 ("FR-16","Store exactly one APPROVED or CORRECTION_REQUESTED decision per open review.","US-17, US-19, US-21, US-22"),
 ("FR-17","Store a positive expected checking time on an open review and expose it to workload and translator views.","US-18"),
 ("FR-18","Compare known open-queue hours with manually saved weekly availability and separate unscored reviews.","US-23"),
 ("FR-19","Create and edit manager-owned projects and draft/assigned activities with planned dates.","US-24"),
 ("FR-20","Assign one responsible translator and optional supporting translators with ownership and quota checks.","US-25"),
 ("FR-21","Show translator open assignments, planned-date overlaps and replacement candidate workload.","US-26, US-27"),
 ("FR-22","Replace the responsible translator atomically without creating a second responsible assignment.","US-28"),
 ("FR-23","Assign an additional Chief Editor and transfer an open review with an immutable audit record.","US-29"),
 ("FR-24","Aggregate work records, rework volume, hours, record counts and latest estimate per activity.","US-30"),
 ("FR-25","Expose estimated total work as completed-volume snapshot plus remaining volume; never invent a legacy value.","US-31"),
 ("FR-26","Flag activities with rising estimated total, low progress or missing work using disclosed thresholds.","US-32"),
 ("FR-27","Flag translators with a high correction/redo rate or slow timed pace within the same volume unit.","US-33"),
 ("FR-28","Report every translated, remaining and estimated volume in pages for all roles, with rework kept as a separate page count.","US-34"),
 ("FR-29","Keep read and past notifications until explicit deletion; support read-all and single delete.","S4-E"),
 ("FR-30","Store review bytes privately with opaque keys and SHA-256 metadata; never expose a public static path.","US-12, US-13, US-17"),
]

nfr = [
 ("NFR-01","Security","Every protected request is authenticated and authorized on the server; client route guards are a second layer.","US-02"),
 ("NFR-02","Security","Passwords are hashed with BCrypt strength 12; login failures do not reveal whether an email exists.","US-01"),
 ("NFR-03","Security","State-changing requests require a CSRF token; the auth cookie is HttpOnly and SameSite=Lax.","US-01, US-02"),
 ("NFR-04","Privacy / Integrity","Review documents are private files, not public static assets; foreign reads return 404/403 without metadata.","US-12, US-13, US-17"),
 ("NFR-05","Integrity","Foreign keys, uniqueness rules and Flyway migrations protect assignments, cycles and records.","All"),
 ("NFR-06","Usability","Role-specific navigation, labelled controls, keyboard focus, error states and 1440/1024/390 layouts.","All"),
 ("NFR-07","Reliability","Review decisions and submissions use row locks and transactions so concurrent requests cannot create duplicate cycles.","US-12, US-17, S4-A"),
 ("NFR-08","Maintainability","Layered modular monolith with explicit controller/service/repository/model boundaries and regression tests.","All"),
 ("NFR-09","Portability","Java 17, Node 22 and PostgreSQL 17 run through documented commands and Docker Compose.","All"),
 ("NFR-10","Performance honesty","Reads are batched where the demo portfolio grows; no production SLA or throughput guarantee is claimed.","US-03, US-16, US-30"),
 ("NFR-11","Availability","The application is verified locally; a public production deployment and availability guarantee are not provided.","All"),
 ("NFR-12","Auditability","Review cycles, correction pages, edit approvals and review transfers retain who/what/when history.","US-07, US-14, US-29"),
]

itr = [
 ("ITR-01","Runtime baseline: Java 17, Spring Boot 3.5, React 19, TypeScript 5.9, PostgreSQL 17, Flyway V1–V15.","All"),
 ("ITR-02","Local database and app start through `docker compose up -d --wait`, `mvn spring-boot:run`, `npm run dev`.","All"),
 ("ITR-03","Schema changes use additive Flyway migrations; applied migrations are never edited.","All"),
 ("ITR-04","Secrets and deployment-specific values are environment variables; no production credentials are committed.","All"),
 ("ITR-05","Demo users and the showcase portfolio are seeded only in non-production profiles.","All"),
 ("ITR-06","Production transition needs HTTPS, Secure cookies, narrowed CORS, a real JWT secret and a persistent document root.","All"),
 ("ITR-07","Database metadata and private review bytes must be backed up together and restored consistently.","All"),
 ("ITR-08","Teacher access requires a public URL and demo accounts; localhost is not a public deployment.","All"),
]

# ---------------------------------------------------------------- document helpers
doc = Document()
sec = doc.sections[0]
sec.top_margin = Cm(2.0); sec.bottom_margin = Cm(2.0); sec.left_margin = Cm(2.0); sec.right_margin = Cm(2.0)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(12)
normal.paragraph_format.line_spacing = 1.0
normal.paragraph_format.space_before = Pt(0)
normal.paragraph_format.space_after = Pt(0)
normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
for name, size in [("Heading 1", 16), ("Heading 2", 13), ("Heading 3", 12), ("Title", 24), ("Subtitle", 13)]:
    st = styles[name]
    st.font.name = "Times New Roman"
    st.font.size = Pt(size)
    st.font.bold = True
    st.font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)
    st.paragraph_format.space_before = Pt(10)
    st.paragraph_format.space_after = Pt(4)
    st.paragraph_format.line_spacing = 1.0

def p(text="", bold=False, italic=False, size=12, align=None, space_after=0, style=None):
    par = doc.add_paragraph(style=style)
    if align == "center": par.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if align == "right": par.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    par.paragraph_format.line_spacing = 1.0
    par.paragraph_format.space_after = Pt(space_after)
    run = par.add_run(text)
    run.font.name = "Times New Roman"
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    return par

def bullets(items):
    for item in items:
        par = doc.add_paragraph(style="List Bullet")
        par.paragraph_format.line_spacing = 1.0
        par.paragraph_format.space_after = Pt(2)
        run = par.add_run(item)
        run.font.name = "Times New Roman"
        run.font.size = Pt(12)

def h1(text):
    doc.add_page_break()
    doc.add_heading(text, level=1)

def h2(text):
    doc.add_heading(text, level=2)

def h3(text):
    doc.add_heading(text, level=3)

def shade(cell, color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color)
    tcPr.append(shd)

def table(headers, rows, widths=None, font_size=9.5, header_color="1F3A5F"):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr = t.rows[0].cells
    for i, htext in enumerate(headers):
        hdr[i].text = ""
        par = hdr[i].paragraphs[0]
        run = par.add_run(htext)
        run.bold = True
        run.font.name = "Times New Roman"
        run.font.size = Pt(font_size)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        shade(hdr[i], header_color)
    for row in rows:
        cells = t.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = ""
            par = cells[i].paragraphs[0]
            par.paragraph_format.line_spacing = 1.0
            run = par.add_run(str(value) if value is not None else "")
            run.font.name = "Times New Roman"
            run.font.size = Pt(font_size)
    if widths:
        total = sum(widths)
        scale = 6.5 / total if total > 6.5 else 1.0
        widths = [w * scale for w in widths]
        t.autofit = False
        t.allow_autofit = False
        for i, w in enumerate(widths):
            t.columns[i].width = Inches(w)
            for cell in t.columns[i].cells:
                cell.width = Inches(w)
    return t

def code_block(text, caption=None, max_chars=95):
    if caption:
        p(caption, bold=True, size=10, space_after=2)
    t = doc.add_table(rows=1, cols=1)
    t.style = "Table Grid"
    cell = t.rows[0].cells[0]
    cell.text = ""
    shade(cell, "F4F6F8")
    par = cell.paragraphs[0]
    par.paragraph_format.line_spacing = 1.0
    run = par.add_run(text.strip("\n"))
    run.font.name = "Courier New"
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
    p("", size=4)

def figure(path, caption, width=6.5):
    path = Path(path)
    if not path.exists():
        p(f"[Figure missing: {path.name}]", italic=True, size=9)
        return
    doc.add_picture(str(path), width=Inches(width))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    p(caption, italic=True, size=9, align="center", space_after=4)

def snippet(path, start, end, caption):
    lines = (ROOT / path).read_text().splitlines()
    text = "\n".join(lines[start-1:end])
    code_block(text, caption)

def footer_page_numbers():
    footer = sec.footer
    par = footer.paragraphs[0]
    par.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = par.add_run()
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    run._r.addnext(fld)

# ---------------------------------------------------------------- title page
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
title.paragraph_format.space_before = Pt(120)
run = title.add_run("EasyLang Activity Monitoring")
run.font.name = "Times New Roman"; run.font.size = Pt(28); run.bold = True
sub = doc.add_paragraph(); sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = sub.add_run("Final Project Documentation")
run.font.name = "Times New Roman"; run.font.size = Pt(20); run.bold = True
sub2 = doc.add_paragraph(); sub2.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = sub2.add_run("A full-stack translation activity monitoring system for Translators, Chief Editors and Project Managers")
run.font.name = "Times New Roman"; run.font.size = Pt(12); run.italic = True
p("", size=12)
meta = [
    ("Course", "CSS 342 · Software Engineering Practice"),
    ("Project", "Project 3 · Activity Monitoring"),
    ("Product", "EasyLang"),
    ("Version", "Final delivery · 2026-12-08"),
    ("Repository", "https://github.com/Aibek-koken/Activity-Monitoring"),
    ("Verified commit", "09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76 + pages-only volume fix"),
]
t = doc.add_table(rows=0, cols=2)
t.alignment = WD_TABLE_ALIGNMENT.CENTER
for k, v in meta:
    cells = t.add_row().cells
    cells[0].text = k; cells[1].text = v
    for i in range(2):
        for run in cells[i].paragraphs[0].runs:
            run.font.name = "Times New Roman"; run.font.size = Pt(11)
    cells[0].paragraphs[0].runs[0].bold = True
p("", size=12)
p("Prepared by the EasyLang development team. The documentation describes only features verified in the repository and in the executed test evidence. Known limitations and unfinished human processes are stated explicitly.", italic=True, size=10, align="center")

# ---------------------------------------------------------------- TOC
doc.add_page_break()
doc.add_heading("Table of Contents", level=1)
toc_entries = [
    ("1. Project Requirements Specification", "requirements"),
    ("2. Project Main Functions (Annotated Task List)", "functions"),
    ("3. Project System Architecture", "architecture"),
    ("4. Project Data Modeling", "data"),
    ("5. Project UI Design", "ui"),
    ("6. Project Software Development Code", "code"),
    ("7. Project Software Testing", "testing"),
    ("8. Project Software Maintenance", "maintenance"),
    ("References", "references"),
    ("Appendix A. Database Schema", "appendix_a"),
    ("Appendix B. User Story Status Summary", "appendix_b"),
    ("Appendix C. Test Evidence Index", "appendix_c"),
]
TOC_JSON = OUT / "toc_pages.json"
TOC_PAGES = json.loads(TOC_JSON.read_text()) if TOC_JSON.exists() else {}
toc_table = doc.add_table(rows=0, cols=2)
toc_table.alignment = WD_TABLE_ALIGNMENT.CENTER
for label, key in toc_entries:
    cells = toc_table.add_row().cells
    cells[0].text = label; cells[1].text = str(TOC_PAGES.get(key, ""))
    cells[0].width = Inches(5.7); cells[1].width = Inches(0.6)
    for i in range(2):
        for run in cells[i].paragraphs[0].runs:
            run.font.name = "Times New Roman"; run.font.size = Pt(12)
    cells[1].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT

# ---------------------------------------------------------------- Section 1
h1("1. Project Requirements Specification")
p("This section presents the requirements baseline used for the final delivery. User requirements are taken verbatim from the final workbook `EasyLang_User_Stories_Sprint_4_Updated.xlsx` (sheet `main`). The workbook contains 34 numbered rows and six Sprint 4 additions (S4-A…S4-F); rows US-19…US-22 are explicitly marked as included in US-17. The traceability matrix therefore contains 40 rows and 36 unique stories. Functional, non-functional and transition requirements were derived from the implemented behaviour and the teacher's documentation requirements; they do not add product rules that are absent from the workbook.")
h2("1.1 User Requirements (User Stories)")
p("The table uses the teacher's `# / Type of Requirement / Definition / Related to` structure. Story IDs and wording are preserved so that the workbook, code, tests and this report can be cross-checked.")
rows = []
for s in stories:
    rows.append([s["us"], "User / Stakeholder", f"{s['us']}: {s['text']}", s["role"]])
table(["#", "Type of Requirement", "Definition", "Related to"], rows, widths=[0.55, 1.15, 4.85, 1.05], font_size=8.6)
p("Note: US-19, US-20, US-21 and US-22 are retained for ID continuity but are implemented inside the single US-17 review flow; US-34 is the structured volume-unit story. No US-35 or US-36 exists in the final workbook.", italic=True, size=9, space_after=4)

h2("1.2 Functional System Requirements")
table(["#", "Definition", "Related to"], functional, widths=[0.65, 5.55, 1.1], font_size=9.2)

h2("1.3 Non-functional System Requirements")
p("Only requirements that are evidenced by the implementation or are necessary for a correct transition are listed. No throughput, latency or availability SLA is claimed because the project has no production measurements.")
table(["#", "Category", "Definition", "Related to"], nfr, widths=[0.55, 1.05, 5.0, 1.1], font_size=9.2)

h2("1.4 Implementation / Transition Requirements")
table(["#", "Definition", "Related to"], itr, widths=[0.65, 5.55, 1.1], font_size=9.2)

h2("1.5 Requirement relationships")
bullets([
 "US-01 and US-02 are the security foundation for every other story; a failure here invalidates the role boundaries.",
 "US-03…US-07 form the translator record-keeping chain; US-08…US-12 add time, estimates and submission.",
 "US-12…US-18 and S4-A…S4-F form the document review loop; US-19…US-22 are its merged decision steps.",
 "US-24…US-34 form the manager portfolio, staffing, progress and monitoring chain.",
 "S4-C and S4-D are a two-role pair: a translator request and a manager decision; neither is complete without the other.",
 "US-29 depends on the editorial-team model and on an open review; the review transfer is auditable independently of the project assignment.",
])

# ---------------------------------------------------------------- Section 2
h1("2. Project Main Functions (Annotated Task List)")
p("The annotated task list is organised by work area and role. Each story is shown with its original wording, a brief definition and the practical problem it addresses. The list is the functional bridge between the requirements in Section 1 and the code in Section 6.")
for role in roles_order:
    subset = [s for s in stories if s["role"] == role]
    if not subset:
        continue
    h2(f"Work area: {role}")
    for s in subset:
        par = doc.add_paragraph()
        par.paragraph_format.line_spacing = 1.0
        par.paragraph_format.space_before = Pt(6)
        run = par.add_run(f"{s['us']}: {s['text']}")
        run.bold = True; run.font.name = "Times New Roman"; run.font.size = Pt(11)
        p(f"Brief definition: {s['title']}", size=11)
        p(f"Problem: {problems.get(s['us'], 'The current process does not provide a reliable, auditable way to perform this task.')}", size=11)

# ---------------------------------------------------------------- Section 3
h1("3. Project System Architecture")
p("EasyLang is a layered modular monolith. One Spring Boot deployable contains the HTTP, security, service, persistence and storage concerns; the React application is a separate static build. There are no microservices, message brokers or independent service deployments. This choice matches the course scope and keeps authorization, transactions and document metadata in one consistency boundary.")
figure(DIAG / "system-architecture.png", "Figure 3.1. EasyLang system architecture (primary editable source: Lucid document f315ddf7-f6fd-4ae6-bdf6-843bdc0088f4; local export is a Graphviz fallback).", width=6.6)
h2("3.1 Architectural layers")
table(["Layer", "Implementation", "Responsibility"], [
 ["Presentation", "React 19 + TypeScript 5.9, Vite, React Router, PDF.js", "Role-specific routes, forms, review workbench, accessible feedback and loading/error states."],
 ["Security boundary", "Spring Security, JWT filter, CSRF cookie repository, CORS", "Authenticate every protected request, enforce role boundaries, reject missing CSRF tokens."],
 ["HTTP API", "REST controllers under `/api/v1`", "Map request/response DTOs, validate method-level input, delegate to services."],
 ["Application services", "AuthService, TranslatorActivityService, TranslatorProgressService, ChiefEditorReviewService, ManagerProjectService, ManagerProgressService, ProjectMonitoringService, WorkRecordEditService, ReminderService", "Own business rules, ownership checks, state transitions, transaction boundaries and file/database coordination."],
 ["Persistence", "Spring Data JPA repositories, PostgreSQL 17", "Entity mapping, row locks, aggregate queries, uniqueness and foreign-key enforcement."],
 ["Storage", "PrivateDocumentStorageService + DocumentUploadService", "Validate PDF/DOCX bytes, write opaque UUID files outside the web root, calculate SHA-256, compensate on rollback."],
 ["Schema lifecycle", "Flyway V1–V15", "Create and evolve the schema; validate on startup; never edit an applied migration."],
 ["Scheduling", "ReminderScheduler + ReminderService", "Hourly evaluation in the configured business zone, deduplicated persisted notifications."],
], widths=[1.1, 2.3, 3.0], font_size=9.2)
h2("3.2 Request and authentication flow")
p("The browser first requests `GET /api/v1/auth/csrf`, which sets a readable `EASYLANG_XSRF_TOKEN` cookie. Login posts the credentials with the token in the `X-XSRF-TOKEN` header. `AuthService` authenticates against `app_users` with BCrypt, and `AuthController` sets the signed JWT in an HttpOnly, SameSite=Lax `EASYLANG_ACCESS_TOKEN` cookie. The React application stores only the safe user profile in memory. On every later request, `JwtAuthenticationFilter` reads the cookie, validates the token and builds an `AuthenticatedUser`; `SecurityConfig` then enforces the role prefix before a controller is reached.")
p("The SPA never receives the JWT value and never accesses PostgreSQL or the private document root directly. All document reads pass through a controller and service that check the responsible translator or the recorded Chief Editor. Cross-role requests return 403; foreign resource reads return 404 without leaking metadata.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/config/SecurityConfig.java", 40, 80,
        "Code 3.1. CSRF cookie repository and role-based request authorization (SecurityConfig.java).")
snippet("backend/src/main/java/com/easylang/activitymonitoring/security/JwtAuthenticationFilter.java", 34, 82,
        "Code 3.2. JWT extraction from the HttpOnly cookie and authentication of the request (JwtAuthenticationFilter.java).")
h2("3.3 Data and document flow")
p("PostgreSQL stores users, projects, activities, assignments, work records, weekly estimates, reviews, annotations, notifications, edit requests and review transfers. Review files are stored in a configurable private filesystem root. The review row stores the original name, server-selected content type, size, SHA-256 and opaque storage key. The database transaction and the file write are coordinated: a transaction synchronization removes a newly written file if the surrounding transaction rolls back.")
p("Review ownership has two distinct meanings that are intentionally preserved. The project editorial team is the current assignment used by the Chief Editor project list. An existing review remains owned by the Chief Editor recorded on that review; a later project reassignment does not silently move the existing review. A corrected upload creates a new cycle for the project's then-current responsible editor, while all earlier cycles remain immutable.")
figure(DIAG / "document-review-sequence.png", "Figure 3.2. Document review and correction sequence, including immutable cycles and rework (editable Lucid source c03d6ac3-6764-4e30-b9eb-3c35b3fa5d76).", width=6.6)
h2("3.4 Deployment topology and constraints")
bullets([
 "Local topology: Docker Compose PostgreSQL on host port 55432, Spring Boot on 8080, Vite on 5173.",
 "The backend is stateless apart from the private file root; the JWT is in a cookie, so no server session store is required.",
 "Production would need HTTPS, `Secure` cookies, narrowed `ALLOWED_ORIGINS`, a real `JWT_SECRET`, a persistent document root and coordinated database/file backup.",
 "There is no public deployment in this delivery; localhost is not a teacher-accessible URL. This is recorded as a submission blocker, not hidden.",
 "The system is a monolith by design. Calling it microservices would misrepresent the code and the operational model.",
])

# ---------------------------------------------------------------- Section 4
h1("4. Project Data Modeling")
p("The data model is derived from the applied PostgreSQL schema after Flyway V15, not from an older README diagram. The compact ERD below shows every application table, primary and foreign keys, important unique constraints and the main relationships. A full column-level schema is in Appendix A; the full Graphviz ERD and the editable Lucid ERD are in `final-delivery/diagrams/`.")
figure(DIAG / "easylang-erd-compact.png", "Figure 4.1. EasyLang ER diagram, compact key-column view. Lucid editable source: 431ec13c-91c0-4830-a993-e9b910a95eda; local PNG/SVG/PDF and DOT are included.", width=6.6)
h2("4.1 Main entities")
table(["Entity", "Purpose", "Key relationships / constraints"], [
 ["app_users", "One account for a Translator, Chief Editor or Project Manager.", "PK id; unique email; role and is_active control login and assignment eligibility."],
 ["projects", "A translation project owned by one Project Manager.", "FK project_manager_id → app_users; project status is derived from activities."],
 ["activities", "A translation activity inside a project.", "PK id; unique activity_number; FK project_id; status, planned dates and volume_unit."],
 ["activity_translators", "Responsible and supporting translator assignments.", "FK activity_id, translator_id; one responsible assignment per activity is enforced by V9; responsible_activity_id supports the quota/history rule."],
 ["work_records", "Daily translated volume, hours and rework pages.", "Unique (activity, translator, record_date); optional rework_review_id ties rework to the latest correction."],
 ["weekly_estimates", "Monday–Sunday remaining-volume estimates.", "Unique (activity, translator, week_start_date); completed_volume_snapshot supports US-31 estimated total."],
 ["reviews", "One immutable review cycle and its document metadata/decision.", "Unique (activity, cycle_number); partial unique open_slot allows at most one open review; review_kind, correction pages, expected hours, result and SHA-256."],
 ["review_annotations", "Highlight, strike-through and box marks with comments.", "FK review_id; page number, kind, normalized rectangles, quoted text, comment, suggested replacement."],
 ["review_transfers", "Audit of a manager moving an open review to another editor.", "FK review_id and three user references; append-only transfer record."],
 ["project_chief_editors", "Responsible and additional Chief Editor assignments.", "FK project_id, chief_editor_id; one responsible editor per project; additional editors are assisting."],
 ["chief_editor_availability", "Manually saved weekly checking capacity.", "PK/FK user_id; weekly_hours and updated_at."],
 ["notifications", "Persisted reminders, correction alerts and edit decisions.", "FK user_id, optional activity_id; unique dedupe_key; soft delete via deleted_at; read state."],
 ["work_record_edit_requests", "One-time approval workflow for an existing daily record.", "FK work_record_id, translator_id and project_manager_id; status, reason, decision timestamps and used_at."],
], widths=[1.35, 2.25, 2.8], font_size=9.0)
h2("4.2 Non-trivial modeling decisions")
bullets([
 "Responsible vs supporting assignment: the association row carries `is_responsible`. The database enforces one responsible translator per activity (V9), while supporting translators may share the activity. Daily volume is personal; the model cannot prove that two translators did not report the same source text. The UI states that reported volume is not verified unique coverage.",
 "Review cycles: `(activity_id, cycle_number)` is unique and `open_slot` is a partial unique slot that permits only one open review. A decision closes the cycle; a correction re-upload creates the next cycle. Earlier documents, marks and feedback are never overwritten. A weekly approval closes the review but does not complete the activity; a final approval completes it.",
 "Rework: work records store rework pages separately and may reference the correction review (`rework_review_id`). Rework reduces outstanding rework only and never increases first-time translated pages. Rework remains page-based even when an activity uses another volume unit; this is a documented release limitation.",
 "Estimated total work: V14 added `completed_volume_snapshot` to weekly estimates. The estimated total is the snapshot plus the saved remaining volume. Legacy estimates without a snapshot are displayed as unknown rather than backfilled with an invented value.",
 "Record edit requests: a request belongs to a record and a manager, carries a reason and one decision, and is consumed once (`used_at`). This preserves an audit trail instead of allowing silent rewrites.",
 "Notifications: a dedupe key makes reminder generation idempotent across scheduler runs. Read state does not delete a notification; only an explicit soft delete hides it.",
 "Volume units: V15 adds a constrained enum (`PAGES`, `WORDS`, `CHARACTERS`, `LINES`). Legacy rows default to pages. Different units are never added or compared in monitoring.",
])
h2("4.3 Integrity rules")
table(["Rule", "Enforcement"], [
 ["One responsible translator per activity", "V9 partial unique index and service checks; replacement keeps a single responsible row."],
 ["At most one open review per activity", "V5 partial unique slot `open_slot`; row locks in the submission/decision services."],
 ["Unique review cycle number", "Unique `(activity_id, cycle_number)`."],
 ["One daily record per translator/activity/date", "Unique constraint plus service validation."],
 ["One weekly estimate per activity/translator/week", "Unique constraint plus upsert under activity row lock."],
 ["Unique activity number and user email", "Database unique constraints and service conflict responses."],
 ["Foreign keys and delete policy", "JPA relationships and schema constraints; soft deactivation of users preserves history."],
 ["Document identity", "SHA-256 stored with the review; duplicate weekly document hash is ignored for the same week."],
], widths=[2.6, 3.8], font_size=9.2)

# ---------------------------------------------------------------- Section 5
h1("5. Project UI Design")
p("The UI is a current-state reconstruction of the implemented product. It is not a claim that these exact images existed in an earlier sprint. The design uses a restrained white canvas, a role-specific context bar, semantic status colours, visible focus, labelled controls and responsive layouts at 1440, 1024 and 390 pixels. The screenshots in this section are real browser captures of the demo data; the User Story IDs next to each screen identify the tasks the screen supports.")
h2("5.1 Design principles")
bullets([
 "One primary action per state, with a plain-language next step rather than a decorative dashboard.",
 "Role first: the Translator sees assigned work, the Chief Editor sees assigned projects and open versions, the Project Manager sees portfolio risk and staffing.",
 "Honest data: unknown is shown as unknown, zero as zero, and reported volume is not presented as verified unique coverage.",
 "Confirmation before mutations that change audit-relevant state (records, estimates, finish, decision, replacement, edit approval).",
 "Accessibility: labelled inputs, `aria-live` feedback, keyboard focus, dialog semantics and a skip link.",
 "Responsive: tables and forms adapt at tablet and mobile; no horizontal page overflow in verified layouts.",
])
screens = [
 ("00-landing.png", "Public — Landing", "—", "Explain the product and sign in."),
 ("01-login.png", "Public — Login", "US-01, US-02", "Authenticate and route to the correct role workspace."),
 ("01-translator-activities.png", "Translator — Assigned activities", "US-03, US-05, US-08, US-10, S4-B", "Search and filter assigned work; next action; personal volume; notification entry."),
 ("02-translator-activity-overview.png", "Translator — Activity overview", "US-04, S4-B, S4-F", "Project, number, status, personal volume, remaining/rework/total and the next action."),
 ("03-translator-daily.png", "Translator — Daily record", "US-06, US-07, US-14, S4-C", "Record translated pages, hours and rework; request a one-time edit for historical records."),
 ("04-translator-estimate.png", "Translator — Weekly estimate", "US-09, US-10, S4-B", "Save the current-week remaining volume and read the estimate history."),
 ("05-translator-versions.png", "Translator — Versions", "US-11, US-12, US-13, US-14, S4-A, S4-F", "Weekly/final upload, correction feedback, marked document and immutable review history."),
 ("06-chief-editor-projects.png", "Chief Editor — Assigned projects", "US-15, US-23", "Responsible/assisting role, open versions, known hours and attention-first ordering."),
 ("07-chief-editor-queue.png", "Chief Editor — Review queue", "US-16, US-17, US-18", "Filter open versions by project, kind and text; see cycle, marks and estimate state."),
 ("08-chief-editor-review.png", "Chief Editor — Review workbench", "US-17, US-18, US-19-22", "PDF viewer, linked marks/comments, expected time and one approve/return decision."),
 ("09-chief-editor-workload.png", "Chief Editor — Workload", "US-23", "Compare known open-queue hours with saved weekly availability; unscored reviews stay separate."),
 ("10-manager-command-center.png", "Project Manager — Command center", "US-24, US-28, US-32, S4-D", "Risk-first overview with links to projects, progress, staffing and edit requests."),
 ("11-manager-projects.png", "Project Manager — Projects", "US-24, US-25, US-34", "Create/open owned projects, filter and see derived status."),
 ("12-manager-project-detail.png", "Project Manager — Project activities", "US-24, US-26, US-29", "Editorial team, activity list and entry to the new-activity form."),
 ("12b-manager-new-activity.png", "Project Manager — New activity", "US-24, US-25, US-34", "Planned dates, pages-only volume, responsible/supporting team and draft save."),
 ("13-manager-activity-progress.png", "Project Manager — Activity progress", "US-30, US-31", "Hours, translated/rework/remaining volume, estimate history and estimated total."),
 ("14-manager-staffing.png", "Project Manager — Staffing", "US-26, US-27, US-28", "Assignments, Availability and People views; replacement decision desk and workload."),
 ("15-manager-chief-editors.png", "Project Manager — Chief Editors", "US-29", "Assign an additional editor from another project and transfer an open review with confirmation."),
 ("16-manager-monitoring.png", "Project Manager — Activity monitoring", "US-32", "Risk-sorted activity list with named reasons and unit-aware amounts."),
 ("17-manager-performance.png", "Project Manager — Translator performance", "US-33", "Correction rate, redo share and timed pace, separated by volume unit."),
 ("18-manager-edit-requests.png", "Project Manager — Edit requests", "S4-C, S4-D", "Read the reason and approve/decline a one-time record correction."),
 ("19b-manager-edit-form.png", "Project Manager — Edit activity", "US-24, US-34", "Edit activity details and planned dates."),
 ("20-mobile-translator.png", "Translator — Mobile list", "US-03, US-05, US-08", "Responsive translator list at 390 px."),
 ("21-mobile-manager-staffing.png", "Project Manager — Mobile staffing", "US-26, US-27", "Responsive staffing view at 390 px."),
]
for idx, (fname, name, us, purpose) in enumerate(screens, 1):
    path = SHOTS / fname
    if path.exists():
        figure(path, f"Figure 5.{idx}. {name}. User tasks: {purpose} Related stories: {us}.", width=5.9)
    else:
        p(f"[Screenshot {fname} not captured in this run; see docs/ux-guide/screens-after for the current-state evidence.]", italic=True, size=9)
h2("5.2 Public mock-up repository")
p("The teacher requires a public link to the mock-up/wireframe repository. A local reconstructed repository is prepared at `final-delivery/mockups/repository/` with an HTML index and the current-state screenshots. It contains no secrets or real client data. Publishing it requires the owner's permission and a public GitHub repository; no public URL is claimed in this report until that action is completed. This is a submission blocker, recorded in `final-delivery/reports/REMAINING_BLOCKERS.md`.")
p("The package distinguishes historical prototypes from current-state evidence. Earlier sprint screenshots in `docs/ux-guide/screens-before/` and `docs/screenshots/` are historical; the images in this section are current-state captures of the audited build.")

# ---------------------------------------------------------------- Section 6
h1("6. Project Software Development Code")
p("This section documents the tools, platforms, languages and environment, then presents meaningful code for the main User Story clusters. The snippets are intentionally selected and explained; the complete repository is not reproduced. Every snippet is from the audited working tree, and no secret, token or real client document is included.")
h2("6.1 Tools, platforms and environment")
table(["Area", "Technology", "Use in the project"], [
 ["Backend language", "Java 17", "Spring Boot application, services, JPA entities and tests."],
 ["Backend framework", "Spring Boot 3.5.6, Spring Security, Spring Data JPA, Bean Validation", "REST API, authentication/authorization, persistence, validation."],
 ["Database", "PostgreSQL 17, Flyway", "Relational data and versioned schema V1–V15."],
 ["Frontend", "React 19.1, TypeScript 5.9, Vite 7.3, React Router 7.9", "Role workspaces, forms, routing, PDF review viewer."],
 ["PDF", "PDF.js 4.10 (viewer), PDFBox 2.0.33 (server-side annotated PDF)", "In-app PDF review and generated marked document."],
 ["Auth", "JWT (jjwt 0.12.6), BCrypt 12, CSRF double-submit cookie", "Cookie authentication and request integrity."],
 ["Testing", "JUnit 5, MockMvc, H2, PostgreSQL, Vitest, Testing Library, Playwright 1.63", "Unit, integration, acceptance and browser verification."],
 ["Runtime", "Docker Compose, Maven 3.9, Node 22.22, npm 10.9", "Local and disposable test environments."],
 ["Documentation", "python-docx, LibreOffice, Graphviz, Lucid MCP", "This report, diagrams and PDF conversion."],
], widths=[1.15, 3.0, 2.45], font_size=9.2)
h2("6.2 Authentication and role boundary (US-01, US-02)")
p("The login flow is deliberately server-authoritative. The controller sets a cookie instead of returning a token to JavaScript; the client never stores the JWT. The security filter reads the cookie and the role matchers reject cross-role prefixes before a controller can run. This is the foundation that prevents the frontend route guard from being the only protection.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/controller/AuthController.java", 38, 58,
        "Code 6.1. Login returns a safe profile and sets the HttpOnly access cookie; logout clears it (AuthController.java).")
snippet("backend/src/main/java/com/easylang/activitymonitoring/config/SecurityConfig.java", 52, 72,
        "Code 6.2. Public auth/health endpoints, role-scoped API prefixes and JSON security errors (SecurityConfig.java).")
h2("6.3 Translator assignment, daily record and weekly estimate (US-03…US-09)")
p("The translator service scopes every read to the signed-in assignment and computes progress from that translator's own records. The activity row is locked for writes so a duplicate date, a concurrent estimate, Finish and a submission cannot race. Supporting translators can read the shared estimate but cannot change the authoritative value.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/TranslatorActivityService.java", 103, 136,
        "Code 6.3. Create a daily record with ownership, date and rework validation (TranslatorActivityService.java).")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/TranslatorProgressService.java", 86, 140,
        "Code 6.4. Finish requires a current zero estimate; final submission creates one review and changes the activity in the same transaction (TranslatorProgressService.java).")
snippet("frontend/src/pages/TranslatorActivityDetailPage.tsx", 465, 505,
        "Code 6.5. Weekly estimate confirmation, success feedback and the next action (TranslatorActivityDetailPage.tsx).")
h2("6.4 Document review and correction (US-12…US-18, S4-A…S4-F)")
p("The review service is the heart of the document loop. It locks the activity and then the review, validates the open state, records exactly one decision, closes the cycle and emits a notification in the same transaction. A correction request requires feedback and at least one page; a duplicate decision returns 409. The annotation service stores normalized rectangles so the same mark renders at any zoom.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/ChiefEditorReviewService.java", 73, 125,
        "Code 6.6. One decision per open review, feedback/pages validation and transactional correction notification (ChiefEditorReviewService.java).")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/ReviewAnnotationService.java", 80, 120,
        "Code 6.7. Create a linked PDF annotation with page, kind, geometry and optional comment (ReviewAnnotationService.java).")
snippet("backend/src/main/java/com/easylang/activitymonitoring/storage/DocumentUploadService.java", 44, 70,
        "Code 6.8. Validate PDF/DOCX bytes before storing an immutable review document (DocumentUploadService.java).")
h2("6.5 Manager projects, staffing and volume units (US-24…US-29, US-34)")
p("The manager service owns projects and activities, assigns the initial team in one transaction and validates ownership. Volume is pages-only: V16 normalizes legacy rows and the create/edit API no longer accepts another unit. The assignment service enforces the one-responsible-translator rule and the five-active-responsible quota.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/ManagerProjectService.java", 101, 146,
        "Code 6.9. Create a draft activity with planned dates, optional team and pages-only volume (ManagerProjectService.java).")
snippet("frontend/src/pages/ManagerProjectDetailPage.tsx", 55, 90,
        "Code 6.10. Manager activity creation sends the selected volume unit to the API (ManagerProjectDetailPage.tsx).")
h2("6.6 Progress, estimated total and monitoring (US-30…US-33)")
p("Manager progress is aggregated from work records independently of current assignments, so historical translators remain visible. Known hours are separated from records with missing hours. The latest estimate is selected by week and update time; estimated total is only shown when the completed-volume snapshot exists. Monitoring thresholds are named constants returned with the response so the UI can explain every flag.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/ProjectMonitoringService.java", 55, 100,
        "Code 6.11. Named monitoring thresholds and risk-rule constants (ProjectMonitoringService.java).")
h2("6.7 Notification history and one-time edit approval (S4-C, S4-D, S4-E)")
p("Notifications are persisted rather than ephemeral. Reading does not delete; a dedupe key prevents duplicate reminders. The edit-request service records a reason and one decision, and consumes the approval only when the translator saves the record. This makes a historical correction auditable instead of a silent overwrite.")
snippet("backend/src/main/java/com/easylang/activitymonitoring/service/WorkRecordEditService.java", 55, 100,
        "Code 6.12. Manager decision on a one-time record edit request (WorkRecordEditService.java).")
h2("6.8 Working system, configuration and demo access")
p("The verified system is available only on the local development environment at the time of delivery. The backend health endpoint returned `{\"status\":\"UP\"}` and the Vite page returned HTTP 200. There is no public deployment URL; this is a submission blocker and must not be presented as a working public link.")
table(["Item", "Value"], [
 ["Local web URL", "http://localhost:5173"],
 ["Local API health", "http://localhost:8080/actuator/health"],
 ["PostgreSQL", "localhost:55432, database `easylang`, user `easylang`"],
 ["Verified commit", "09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76 + pages-only volume fix"],
 ["Demo password", "`Demo123!` for the fictional demo accounts; rotate/remove before any public deployment"],
 ["Translator demo", "translator@easylang.local (Maya Chen)"],
 ["Chief Editor demo", "editor@easylang.local (Elias Brooks); editor2@easylang.local (Sofia Bianchi)"],
 ["Project Manager demo", "manager@easylang.local (Oliver Grant)"],
 ["Storage", "`backend/data/review-documents` (private, Git-ignored; override with DOCUMENT_STORAGE_ROOT)"],
 ["File limit", "20 MiB validated application limit; multipart limits 21/22 MB"],
], widths=[1.6, 4.8], font_size=9.2)
p("Launch:")
code_block("""docker compose up -d --wait
cd backend && mvn spring-boot:run
cd frontend && npm install && npm run dev
# open http://localhost:5173""", "Code 6.13. Local launch commands.")
p("Production transition requires a real JWT secret, HTTPS, Secure cookies, a narrowed CORS origin list, a persistent private document root, coordinated database/file backup and demo seeding disabled. These are transition requirements, not implemented production features.")

# ---------------------------------------------------------------- Section 7
h1("7. Project Software Testing")
p("Testing used the teacher's three mandatory types — Usability, Unit and Customer Acceptance (QA) — plus Integration and End-to-End tests where they add evidence. The complete test plan is in `final-delivery/testing/TEST_PLAN.md`; the case-level matrix is in `TEST_COVERAGE_MATRIX.xlsx`; logs and screenshots are in `final-delivery/testing/logs/` and `screenshots/`. Historical test counts were not reused: all counts below are from the Stage 2 runs on this working tree.")
h2("7.1 Tools and environment")
table(["Type", "Tools / environment", "Purpose"], [
 ["Unit — backend", "JUnit 5, Spring Boot Test, MockMvc, Mockito, H2 2.3", "Service rules, validation, role denial, state transitions."],
 ["Unit — frontend", "Vitest 3.2.4, jsdom 27, Testing Library, user-event", "Components, formatting, URL filters, mutation payloads, error states."],
 ["Integration", "Spring Boot + H2 and PostgreSQL 17; Flyway V1–V15", "Controller/service/repository/security/database collaboration."],
 ["Acceptance", "MockMvc integration scenarios + Playwright 1.63 browser flows", "Given/When/Then behavior for each story."],
 ["E2E", "Playwright with a disposable PostgreSQL cluster and private document root", "Cross-role submission, correction, approval and security checks."],
 ["Usability", "Protocol + observation workbook; real participants", "Human task completion; PENDING HUMAN TESTING."],
], widths=[1.25, 3.1, 2.25], font_size=9.2)
h2("7.2 Unit testing")
p("The final backend suite contains 122 tests: 116 passed, 0 failures, 0 errors and 6 intentional PostgreSQL-profile skips. The final frontend suite contains 130 tests in 25 files, all passed. The six backend skips require `POSTGRES_INTEGRATION_TESTS=true` and a real PostgreSQL database; they are covered by the isolated runner when that environment is available. No test was deleted, weakened or skipped to obtain a pass.")
table(["Suite", "Tests", "Passed", "Failed", "Skipped", "Result"], [
 ["Backend baseline (before Stage 2)", "121", "115", "0", "6", "PASS"],
 ["Backend final (after US-34 fix)", "122", "116", "0", "6", "PASS"],
 ["Frontend baseline", "129", "129", "0", "0", "PASS"],
 ["Frontend final", "130", "130", "0", "0", "PASS"],
], widths=[2.2, 0.7, 0.7, 0.7, 0.7, 1.0], font_size=9.2)
p("Representative test functions and their purpose:")
table(["Area", "Representative test", "What it proves"], [
 ["Auth", "validLoginReturnsUserAndSetsHttpOnlyCookie", "Login returns the safe profile and an HttpOnly cookie."],
 ["Auth", "invalidCredentialsAreRejectedWithGenericMessage", "No account enumeration."],
 ["Roles", "rejectsWrongRoleAtHttpBoundary", "A translator cannot call manager APIs."],
 ["Records", "translatorCanCreateDailyWorkRecordAndProgressUpdates", "Daily record persists and progress changes."],
 ["Records", "duplicateDailyWorkRecordIsRejected", "One record per translator/activity/date."],
 ["Estimates", "yearBoundaryUsesMondayInAlmatyAndPersistsOneCurrentEstimate", "Business-zone week boundary and upsert."],
 ["Finish", "finishAndSubmitRequireCurrentZeroAndCreateOneReview", "Zero + responsible + one review."],
 ["Review", "openReviewCanBeScheduledAndClosedOnlyOnce", "One decision, expected time validation."],
 ["Correction", "reworkPagesReduceOnlyTheOutstandingCorrection", "Rework does not inflate first-time pages."],
 ["Concurrency", "concurrentDecisionsCloseReviewOnceAndNeverDuplicateCorrectionNotification", "Row lock and notification dedupe."],
 ["Manager", "createsAndUpdatesStructuredVolumeUnits", "US-34 create/update persists WORDS/CHARACTERS."],
 ["Monitoring", "doesNotComparePaceAcrossDifferentVolumeUnits", "No meaningless cross-unit comparison."],
 ["Storage", "rejectsForgedExtensionMalformedDocxAndUnsafeFilenameWithoutWritingFiles", "File validation and private storage."],
], widths=[1.0, 3.2, 2.4], font_size=8.8)
h2("7.3 Integration testing")
p("Integration tests exercise controller → service → repository → database, Spring Security, CSRF, Flyway and private storage. The isolated Sprint 4 runner first executes three PostgreSQL migration/concurrency acceptance tests (3/3 passed, 26.4 s in the Stage 2 run), then starts an isolated backend/frontend and runs the cross-role Playwright flow. The default Maven run uses H2 for speed; PostgreSQL-specific behavior is verified by the profile and the isolated runner.")
table(["Integration area", "Evidence", "Result"], [
 ["Flyway V1–V15 on PostgreSQL", "Sprint4PostgresAcceptanceTest (3 tests)", "PASS"],
 ["Review cycle uniqueness/locking", "ReviewCycleConcurrencyTest, Sprint4PostgresAcceptanceTest", "PASS in PostgreSQL profile"],
 ["Private document write/rollback", "DocumentUploadServiceTest, PrivateDocumentStorageServiceTest", "PASS"],
 ["Reminder persistence/dedupe", "ReminderServiceIntegrationTest", "PASS"],
 ["Cross-role browser flow", "e2e/sprint4.spec.ts in the isolated runner", "See 7.5"],
], widths=[2.3, 3.2, 1.1], font_size=9.2)
h2("7.4 Customer Acceptance Testing (QA)")
p("Every final workbook row has a Given/When/Then case in `ACCEPTANCE_TEST_CASES.xlsx`. The table below summarizes the executed result. A PASS is supported by a named automated test or browser scenario; merged rows 19–22 point to the US-17 flow. No PASS is inferred from code inspection alone. Usability results are a separate mandatory block and are not replaced by these automated checks.")
acc = openpyxl.load_workbook(FD / "testing/ACCEPTANCE_TEST_CASES.xlsx", data_only=True)["Acceptance Cases"]
acc_rows = []
for r in range(2, acc.max_row + 1):
    acc_rows.append([acc.cell(r,2).value, acc.cell(r,4).value, acc.cell(r,10).value])
table(["US", "Scenario", "Status"], acc_rows, widths=[0.6, 4.7, 1.2], font_size=8.4)
h2("7.5 End-to-End testing")
p("The isolated runner creates a disposable PostgreSQL cluster, database and document root, runs the migration/concurrency tests, starts isolated backend/frontend processes, runs the desktop cross-role flow and tears everything down. The flow covers final submission, PDF marks, expected time, return with pages, rework, corrected cycle, approval and security denials. It never uses the shared demo database. The Stage 2 work updated stale UI locators in the legacy Sprint 4 spec to the current Sections navigation, queue selectors and return URL. In the best recorded run, flow 1 (final submission → correction → approval → manager progress) passed; flow 2 (weekly version → marks → rework → finish → final approval) still failed at a UI timing/state assertion. This is reported as a known test issue, not a green suite. A separate read-only role smoke passed 1/1. The detailed result and retained logs are in `FINAL_TESTING_SUMMARY.md`.")
h2("7.6 Usability testing (PENDING HUMAN TESTING)")
p("Usability Testing is mandatory for all user tasks. The protocol, consent script, moderator script, 40 task protocols and severity scale are in `USABILITY_TEST_PROTOCOL.docx`; the observation workbook is `USABILITY_RESULTS_TEMPLATE.xlsx`; operating instructions are in `HUMAN_TESTER_HANDOFF.md`. The intended profile is a Translator, a Chief Editor and a Project Manager who did not implement the feature; at least five participants should be recruited across the profiles.")
p("The protocol records completion time, success/partial/failure, hesitations, wrong turns, verbal comments, assistance requested, severity 1–4 and a recommended improvement. No participant name, time, quote, success rate or feedback is invented in this report. Until real sessions are completed, Section 7.6 is explicitly **PENDING HUMAN TESTING** and the documentation is a review draft, not a final submission-ready report.")
table(["Usability element", "Status", "Evidence"], [
 ["Protocol and consent", "READY", "USABILITY_TEST_PROTOCOL.docx"],
 ["Observation template", "READY", "USABILITY_RESULTS_TEMPLATE.xlsx"],
 ["Demo accounts and data", "READY", "HUMAN_TESTER_HANDOFF.md"],
 ["Real participant sessions", "PENDING", "No human session run by the agent"],
 ["Real findings and severity", "PENDING", "To be filled by the team"],
 ["Video of usability process", "PENDING", "Video team action"],
], widths=[2.3, 1.2, 3.1], font_size=9.2)
h2("7.7 Analysis of results and readiness")
p("The automated layers show a coherent, secure and well-tested core: authentication, role isolation, record keeping, estimates, submission, review cycles, corrections, manager staffing and monitoring all have direct tests. The final audit standardized volume reporting on pages across Manager and Translator (US-34), removing the words/pages mismatch with backend/frontend regression tests. The remaining gaps are not hidden: one isolated E2E flow is still red/flaky, the public deployment and public mock-up link are owner actions, the human usability evidence is pending, DOCX is download-only, rework has its own page count, and closed Chief Editor history is not browsable.")
p("System readiness: functionally ready for a supervised local demonstration and for the course's code/documentation review. Not ready for an unsupervised public production launch until HTTPS/cookies/CORS, secrets, persistent storage and backup are configured. Not ready for final submission until the public URL, public mock-up link and real usability results are supplied.")

# ---------------------------------------------------------------- Section 8
h1("8. Project Software Maintenance")
p("The maintenance plan covers the next release rather than claiming that these activities are already implemented. The three activities below address the highest risks observed in the audit: data/files consistency, security/regression discipline, and user feedback-driven improvement.")
table(["Problem / Activity", "Solution", "Expected Results"], [
 ["Database metadata and private review documents can diverge after a failure; there is no object-storage adapter or orphan reconciliation.",
  "Introduce a coordinated backup/restore procedure: nightly PostgreSQL dump plus a versioned private document snapshot; restore into a staging environment and verify SHA-256 metadata against file bytes. Add a reconciliation job that reports missing/orphan files and a retention policy for closed reviews.",
  "A restore can be rehearsed and verified; missing or orphan documents are detected before they affect a review; retention is explicit and auditable."],
 ["Security patches, dependency updates and UI refactors can regress authentication, CSRF, role boundaries or the review workflow.",
  "Maintain a monthly maintenance window: update Java/Node/Spring/React dependencies in a branch, run backend + frontend + isolated E2E, review Flyway compatibility, and require a green regression before merge. Keep the six PostgreSQL-gated tests in the release gate and rotate demo credentials.",
  "Known vulnerabilities are reduced on a predictable cadence; role/CSRF/review regressions are caught before release; migration history remains consistent."],
 ["Real usability feedback and feature requests are not yet part of the release cycle; DOCX preview and non-page rework are known limitations.",
  "After each usability round, triage severity 3–4 findings into the backlog, add a regression test for each fix, and publish a short release note. Evaluate DOCX preview and a scoped non-page rework model only if user evidence shows they are required; do not add them speculatively.",
  "Improvements are traceable to real user evidence; every accepted change has a test; the next release is scoped by demonstrated need rather than assumption."],
], widths=[2.2, 2.7, 1.9], font_size=9.0)

# ---------------------------------------------------------------- References
h1("References")
refs = [
 "Project Documentation Requirements 2024 (course PDF, 18 pages). Included in `final-delivery/inputs/teacher-original-pdfs/documentation.pdf`.",
 "Project Presentation Requirements 2024 (course PDF, 1 page). Included in `final-delivery/inputs/teacher-original-pdfs/presentation-requirements.pdf`.",
 "Project Assessment Criteria (course PDF, 1 page). Included in `final-delivery/inputs/teacher-original-pdfs/assessment-criteria.pdf`.",
 "EasyLang final User Stories workbook, `EasyLang_User_Stories_Sprint_4_Updated.xlsx`, sheet `main`.",
 "EasyLang repository, `https://github.com/Aibek-koken/Activity-Monitoring`, commit `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` plus Stage 2 US-34 fix.",
 "EasyLang README, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DESIGN.md`, `docs/run.md`, `docs/STATE.md`.",
 "Spring Boot 3.5, Spring Security, Spring Data JPA, Flyway and PostgreSQL documentation.",
 "React 19, TypeScript 5.9, Vite 7, React Router 7 and PDF.js documentation.",
 "OWASP Application Security Verification Standard and CSRF prevention guidance (concepts used for the security review).",
 "Playwright, Vitest, JUnit 5 and Testing Library documentation.",
]
for i, r in enumerate(refs, 1):
    p(f"[{i}] {r}", size=10, space_after=3)

# ---------------------------------------------------------------- Appendix A
h1("Appendix A. Database Schema")
p("The following table is generated from the live PostgreSQL `information_schema` after Flyway V15. It lists every application column, its type and nullability. `flyway_schema_history` is omitted because it is infrastructure, not a domain table.")
schema_rows = []
schema_text = Path("/tmp/schema.txt")
if schema_text.exists():
    for line in schema_text.read_text().splitlines():
        parts = line.split("|")
        if len(parts) >= 4:
            schema_rows.append(parts[:4])
table(["Table", "Column", "Type", "Nullable"], schema_rows, widths=[1.6, 2.2, 1.7, 0.7], font_size=8.0)
p("Source query: `select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name not like 'flyway%' order by table_name, ordinal_position;`", italic=True, size=9)

# ---------------------------------------------------------------- Appendix B
h1("Appendix B. User Story Status Summary")
p("All 40 workbook rows have an honest status in `USER_STORY_TRACEABILITY.xlsx`. The summary below uses the same status vocabulary as the audit: IMPLEMENTED, PARTIAL, MISSING, NOT VERIFIED.")
audit = openpyxl.load_workbook(FD / "audit/USER_STORY_TRACEABILITY.xlsx", data_only=True)["Traceability Matrix"]
summary_rows = []
for r in range(2, audit.max_row + 1):
    summary_rows.append([audit.cell(r,1).value, audit.cell(r,2).value, audit.cell(r,6).value, str(audit.cell(r,17).value)[:90]])
table(["US", "Role", "Status", "Gap / note"], summary_rows, widths=[0.6, 1.25, 0.9, 4.0], font_size=8.4)
p("US-34 was PARTIAL at baseline and is IMPLEMENTED after the pages-only fix. US-19…US-22 are merged into US-17 by the workbook, not missing. No status is set to IMPLEMENTED solely because a file exists; the audit records the endpoint, service, entity and executed test/evidence for each row.", size=10)

# ---------------------------------------------------------------- Appendix C
h1("Appendix C. Test Evidence Index")
table(["Evidence", "Path", "What it supports"], [
 ["Backend baseline log", "testing/logs/backend-baseline-2026-12-08.txt", "121 tests, 0 failures, 6 skips"],
 ["Backend final log", "testing/logs/backend-final-2026-12-08.txt", "122 tests, 0 failures, 6 skips"],
 ["Frontend unit baseline log", "testing/logs/frontend-unit-baseline-2026-12-08.txt", "129/129 passed"],
 ["Frontend unit final log", "testing/logs/frontend-unit-final-2026-12-08.txt", "130/130 passed"],
 ["Lint / build logs", "testing/logs/frontend-lint-final-2026-12-08.txt; frontend-build-final-2026-12-08.txt", "0 lint errors; production build passed"],
 ["Isolated E2E logs", "testing/logs/e2e-*.txt", "PostgreSQL acceptance and browser flow results; failures and reruns are retained"],
 ["Screenshots", "testing/screenshots/; mockups/screens/", "Current UI evidence for all three roles"],
 ["Acceptance cases", "testing/ACCEPTANCE_TEST_CASES.xlsx", "Given/When/Then and status per story"],
 ["Coverage matrix", "testing/TEST_COVERAGE_MATRIX.xlsx", "Unit/integration/E2E/usability mapping"],
 ["Usability protocol", "testing/USABILITY_TEST_PROTOCOL.docx", "Moderator script and 40 task protocols"],
 ["Usability template", "testing/USABILITY_RESULTS_TEMPLATE.xlsx", "Observation sheet, PENDING HUMAN TESTING"],
 ["Traceability", "audit/USER_STORY_TRACEABILITY.xlsx", "Implementation, endpoints, entities, tests, gaps"],
 ["Diagrams", "diagrams/README.md; DIAGRAM_INDEX.xlsx", "Lucid URLs, local exports and code mapping"],
], widths=[1.8, 3.0, 2.1], font_size=9.0)
p("A failed or blocked test is not converted to a pass. Historical failures from the baseline run are retained in `testing/logs/e2e-baseline-failure-2026-12-08.txt` and explained in `FINAL_TESTING_SUMMARY.md`.")

# page number footer
footer_page_numbers()

# ---------------------------------------------------------------- save
DOCX = OUT / "EasyLang_Final_Documentation.docx"
doc.save(DOCX)
print("wrote", DOCX, "paragraphs", len(doc.paragraphs))

# Convert to PDF with LibreOffice
soffice = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
PDF = OUT / "EasyLang_Final_Documentation.pdf"
subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(OUT), str(DOCX)], check=True,
               stdout=subprocess.PIPE, stderr=subprocess.PIPE)
print("wrote", PDF, PDF.stat().st_size)

# Extract section start pages for a second TOC pass.
import fitz
pdf_doc = fitz.open(PDF)
heading_map = {
    "requirements": "1. Project Requirements Specification",
    "functions": "2. Project Main Functions",
    "architecture": "3. Project System Architecture",
    "data": "4. Project Data Modeling",
    "ui": "5. Project UI Design",
    "code": "6. Project Software Development Code",
    "testing": "7. Project Software Testing",
    "maintenance": "8. Project Software Maintenance",
    "references": "References",
    "appendix_a": "Appendix A. Database Schema",
    "appendix_b": "Appendix B. User Story Status Summary",
    "appendix_c": "Appendix C. Test Evidence Index",
}
pages = {}
for key, heading in heading_map.items():
    for i in range(2, pdf_doc.page_count):
        if heading in pdf_doc[i].get_text():
            pages[key] = i + 1
            break
TOC_JSON.write_text(json.dumps(pages, indent=2))
print("toc pages", pages, "total", pdf_doc.page_count)
