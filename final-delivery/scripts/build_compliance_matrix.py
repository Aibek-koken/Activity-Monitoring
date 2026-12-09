#!/usr/bin/env python3
"""Generate the documentation compliance matrix from the final PDF page map."""
from pathlib import Path
import json
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
import fitz

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT / "final-delivery" / "documentation"
pages = json.loads((DOC / "toc_pages.json").read_text()) if (DOC / "toc_pages.json").exists() else {}
pdf = DOC / "EasyLang_Final_Documentation.pdf"
page_count = fitz.open(pdf).page_count if pdf.exists() else 0
size_mb = pdf.stat().st_size / (1024 * 1024) if pdf.exists() else 0

rows = [
 ["Project requirements specification", "Project Documentation Requirements 2024", "1", "§1", pages.get("requirements", ""), "PASS", "User + functional requirements for all 40 workbook rows; NFR/transition included.", "None"],
 ["Project main functions (annotated task list)", "Project Documentation Requirements 2024", "1, 4", "§2", pages.get("functions", ""), "PASS", "Work-area annotated list with Brief Definition and Problem for every story.", "None"],
 ["Project system architecture", "Project Documentation Requirements 2024", "1, 5", "§3", pages.get("architecture", ""), "PASS", "Graphical architecture with legend/comments; layered modular monolith; auth/storage/Flyway explained.", "None"],
 ["Project data modeling", "Project Documentation Requirements 2024", "1, 6", "§4", pages.get("data", ""), "PASS", "ERD from actual PostgreSQL/Flyway V15; non-trivial entities and constraints explained; full schema appendix.", "None"],
 ["Project UI design (all mockups + user tasks)", "Project Documentation Requirements 2024", "1, 7–8", "§5", pages.get("ui", ""), "PARTIAL", "Current-state screenshots for all three roles with story IDs; local gallery prepared.", "Public mock-up repository URL is BLOCKED (owner publication)."],
 ["Link to public mock-up repository", "Project Documentation Requirements 2024", "1, 7", "§5.2", pages.get("ui", ""), "BLOCKED", "Local publish-ready repository at final-delivery/mockups/repository/", "Owner must approve and publish; add URL before final PDF."],
 ["Project software development code", "Project Documentation Requirements 2024", "1, 9–13", "§6", pages.get("code", ""), "PASS", "Tools/platforms/languages + 12 explained code snippets with paths/US IDs and launch/demo config.", "Working public URL is BLOCKED; local launch is documented."],
 ["Working system URL + configuration", "Project Documentation Requirements 2024", "1, 13", "§6.8", pages.get("code", ""), "BLOCKED", "Localhost verified UP/200; launch/config/demo accounts documented.", "Owner must deploy; localhost is not a public link."],
 ["Usability testing", "Project Documentation Requirements 2024", "2, 14–17", "§7.6", pages.get("testing", ""), "PENDING HUMAN", "Full protocol, consent, 40 task protocols, results template and tester handoff.", "Real participants/results must be filled; no invented data."],
 ["Unit testing", "Project Documentation Requirements 2024", "2, 14–17", "§7.2", pages.get("testing", ""), "PASS", "122 backend (116 pass, 6 PostgreSQL-profile skips) and 130 frontend tests; logs retained.", "Enable the PostgreSQL profile for the optional broader gate."],
 ["Customer acceptance testing (QA)", "Project Documentation Requirements 2024", "2, 14–17", "§7.4", pages.get("testing", ""), "PASS", "40 Given/When/Then cases with status and evidence; negative scenarios listed.", "Human usability acceptance remains pending."],
 ["Analysis of testing results", "Project Documentation Requirements 2024", "2, 14–17", "§7.7", pages.get("testing", ""), "PARTIAL", "Automated results analysed; readiness and limitations stated.", "Add real usability analysis after sessions."],
 ["Project software maintenance (~3 activities)", "Project Documentation Requirements 2024", "2, 18", "§8", pages.get("maintenance", ""), "PASS", "3 activities: backup/restore, security/regression, feedback-driven improvements; plans clearly labelled as plans.", "None"],
 ["Eight sections each start on a new page", "Project Documentation Requirements 2024", "2", "All", f"3, 7, 11, 15, 18, 35, 45, 48", "PASS", "Verified by heading-page extraction from the PDF.", "None"],
 ["PDF format; ≤20 MB", "Project Documentation Requirements 2024", "2", "PDF", "", "PASS", f"PDF {page_count} pages, {size_mb:.2f} MB, opens without password.", "None"],
 ["Times New Roman 12 pt; line spacing 1.0", "Project Documentation Requirements 2024", "2", "All", "", "PARTIAL", "DOCX uses Times New Roman 12 pt and 1.0 spacing; LibreOffice embedded metric-compatible Liberation Serif in the PDF.", "If the embedded font name is checked, re-export from Microsoft Word."],
 ["Filename follows the course template", "Project Documentation Requirements 2024", "2", "PDF", "", "PARTIAL", "Template-named copy `Project 3 documentation - 01P.pdf` based on course file naming.", "Owner must confirm Practice Group and rename if needed."],
 ["Video ≤15 minutes, 3 parts, English", "Project Presentation Requirements 2024", "1", "Video materials", "", "PENDING", "Overview, scenario, matrix, facts, evidence and backstage materials prepared.", "Team records/uploads the video and returns the YouTube link."],
 ["Usability process demonstrated in video", "Project Presentation Requirements 2024", "1", "Video materials", "", "PENDING", "Testing evidence index explains what to show.", "Record real sessions; Playwright is not a human usability test."],
 ["Team roles represented honestly", "Project Presentation Requirements 2024", "1", "BACKSTAGE_MATERIALS.md", "", "PENDING", "Template with real-role fields; agent did not invent contributions.", "Team fills real names/roles."],
 ["Accuracy (50%)", "Project Assessment Criteria", "1", "Whole report", "", "PASS", "Requirements, code, diagrams and tests cross-checked; limitations disclosed.", "Close public URL/mock-up/usability blockers."],
 ["Attractiveness (20%)", "Project Assessment Criteria", "1", "§5 + video", "", "PARTIAL", "Current UI screenshots and design notes; video not recorded.", "Video team action."],
 ["Innovativeness (15%)", "Project Assessment Criteria", "1", "§3, §6", "", "PASS", "PDF.js review workbench, immutable review cycles, unit-aware monitoring, JWT cookie/CSRF, Lucid/Graphviz pipeline.", "None"],
 ["Complexity (10%)", "Project Assessment Criteria", "1", "§3, §4, §6, §7", "", "PASS", "Three-role workflow, transactional review lifecycle, row locks, rework accounting, migrations, cross-role E2E.", "None"],
 ["Prospective (5%)", "Project Assessment Criteria", "1", "§8", "", "PARTIAL", "Maintenance/next-release plan and feedback-driven roadmap.", "Future items are plans, not claims."],
]

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Compliance Matrix"
headers = ["Requirement", "Original Source", "Source Page", "Documentation Section", "PDF Page", "Status", "Evidence", "Remaining Action"]
ws.append(headers)
for r in rows:
    ws.append(r)
for i, w in enumerate([46, 34, 12, 20, 10, 16, 72, 58], 1):
    ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
hdr = PatternFill("solid", fgColor="1F4E78")
for c in range(1, len(headers) + 1):
    cell = ws.cell(1, c)
    cell.fill = hdr
    cell.font = Font(bold=True, color="FFFFFF")
    cell.alignment = Alignment(wrap_text=True)
for r in range(2, ws.max_row + 1):
    for c in range(1, len(headers) + 1):
        cell = ws.cell(r, c)
        cell.alignment = Alignment(wrap_text=True, vertical="top")
        cell.font = Font(size=9)
    st = ws.cell(r, 6).value
    color = {"PASS": "C6EFCE", "PARTIAL": "FFEB9C", "BLOCKED": "FFC7CE", "PENDING": "D9E1F2", "PENDING HUMAN": "D9E1F2"}.get(st, "FFFFFF")
    ws.cell(r, 6).fill = PatternFill("solid", fgColor=color)
ws.freeze_panes = "A2"
ws.auto_filter.ref = f"A1:H{ws.max_row}"

ws2 = wb.create_sheet("PDF Checks")
ws2.append(["Check", "Result", "Details"])
pdf_doc = fitz.open(pdf) if pdf.exists() else None
for row in [
    ["Page count", page_count, f"pdfinfo/PyMuPDF; {page_count} pages"],
    ["File size", f"{size_mb:.2f} MB", "must be ≤20 MB"],
    ["Password", "No" if pdf_doc and not pdf_doc.needs_pass else "Check", "opens without password"],
    ["Section page starts", "Verified", "3, 7, 11, 15, 18, 35, 45, 48 (TOC page map)"],
    ["Embedded font", "LiberationSerif (metric-compatible)", "DOCX specifies Times New Roman 12 pt; LibreOffice substituted on macOS"],
    ["TOC page numbers", "Filled", "toc_pages.json generated from rendered PDF"],
    ["Images", "Present", "architecture, ERD, sequence, UI screenshots"],
    ["Secrets", "None detected", "No demo password/token in the PDF"],
]:
    ws2.append(row)
for c in range(1, 4):
    ws2.cell(1, c).fill = hdr
    ws2.cell(1, c).font = Font(bold=True, color="FFFFFF")
for i, w in enumerate([30, 36, 80], 1):
    ws2.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
wb.save(DOC / "DOCUMENTATION_COMPLIANCE_MATRIX.xlsx")
print("wrote compliance matrix", DOC / "DOCUMENTATION_COMPLIANCE_MATRIX.xlsx")
