#!/usr/bin/env python3
"""Generate the human usability protocol DOCX from the final story workbook."""
from pathlib import Path
import openpyxl
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "final-delivery" / "testing"
src = openpyxl.load_workbook(ROOT / "final-delivery/inputs/EasyLang_User_Stories_Sprint_4_Updated.xlsx", data_only=True)
ws = src["main"]
stories = []
for r in range(3, 43):
    us = ws.cell(r, 1).value
    if not us:
        continue
    raw_us = str(us).strip()
    if raw_us.endswith(".0") and raw_us[:-2].isdigit():
        raw_us = f"US-{int(float(raw_us)):02d}"
    stories.append((raw_us, str(ws.cell(r, 2).value or "").strip(),
                    str(ws.cell(r, 9).value or "User").strip(), str(ws.cell(r, 3).value or "").strip()))

doc = Document()
style = doc.styles["Normal"]
style.font.name = "Times New Roman"
style.font.size = Pt(12)
style.paragraph_format.space_after = Pt(4)
for section in doc.sections:
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run("EasyLang Activity Monitoring\nUsability Testing Protocol")
run.bold = True
run.font.size = Pt(20)
doc.add_paragraph("Final course project · Stage 2 testing package · 2026-12-08", style="Subtitle")
doc.add_paragraph("Status: protocol ready; results are PENDING HUMAN TESTING. This document contains no invented participant data.")

doc.add_heading("1. Purpose", level=1)
doc.add_paragraph("This protocol verifies whether representative Translator, Chief Editor and Project Manager users can complete the EasyLang user tasks described in the final User Stories. A team member acts as moderator, a second person observes and records, and the session is video-recorded with consent for the course presentation.")

doc.add_heading("2. Participants and profiles", level=1)
for text in [
    "Translator profile: a person who translates documents and reports daily/weekly progress; comfortable with web applications and PDF files.",
    "Chief Editor profile: a senior translator or editor who checks documents, writes correction feedback and plans a review queue.",
    "Project Manager profile: a coordinator who creates projects, assigns staff, monitors progress and resolves record-edit requests.",
    "Recruit at least five participants across the three profiles. Do not use team members who implemented the feature as usability participants.",
]:
    doc.add_paragraph(text, style="List Bullet")

doc.add_heading("3. Session setup", level=1)
for text in [
    "Use a clean browser profile. The environment is local unless the owner provides a public URL.",
    "Start PostgreSQL, the Spring Boot API and the Vite frontend. Verify /actuator/health = UP and the login page loads.",
    "Use only demo accounts and fictional documents. Never use a real client document.",
    "Demo accounts: translator@easylang.local (Translator), editor@easylang.local (Chief Editor), manager@easylang.local (Project Manager); password Demo123!. The team may create additional demo accounts in Staffing → People.",
    "Open the recording, read the consent text, and start the timer only after the participant understands the task.",
    "Do not help with the interface. If the participant is blocked for more than 60 seconds, record the problem and give the minimum hint needed to continue.",
]:
    doc.add_paragraph(text, style="List Bullet")

doc.add_heading("4. Consent script", level=1)
doc.add_paragraph("“We are evaluating EasyLang, a translation activity monitoring system built for a university project. We are testing the interface, not you. Please think aloud while you work. We will record the screen and your voice; the recording will be used only for the course presentation and will not be published with your name. You may stop at any time. Do you consent to participate and to be recorded?”")

doc.add_heading("5. Moderator script", level=1)
doc.add_paragraph("“Thank you. I will give you one task at a time. Please read it aloud, then complete it as you normally would. There is no time limit that you need to beat. If something is confusing, say what you are looking for. I will not answer questions about how the system works during the task.”")

doc.add_heading("6. Task protocols", level=1)
for i, (us, title_text, role, text) in enumerate(stories, 1):
    doc.add_heading(f"UT-{i:02d} · {us} · {title_text}", level=2)
    p = doc.add_paragraph()
    p.add_run("Target profile: ").bold = True
    p.add_run(role)
    p = doc.add_paragraph()
    p.add_run("User story: ").bold = True
    p.add_run(text)
    p = doc.add_paragraph()
    p.add_run("Goal / output: ").bold = True
    p.add_run(title_text)
    p = doc.add_paragraph()
    p.add_run("Inputs: ").bold = True
    p.add_run("Demo account, fictional project/activity, synthetic PDF/DOCX where the task needs a document.")
    p = doc.add_paragraph()
    p.add_run("Preconditions: ").bold = True
    p.add_run("The environment is running and the participant is signed in with the role named above. The relevant demo activity/project exists.")
    p = doc.add_paragraph()
    p.add_run("Task instruction: ").bold = True
    p.add_run(f"“Using EasyLang, please {title_text[0].lower() + title_text[1:] if title_text else 'complete the story goal'}.”")
    p = doc.add_paragraph()
    p.add_run("Success criteria: ").bold = True
    p.add_run("The participant completes the goal without moderator help; the resulting state is visible in the UI or persisted after refresh.")
    p = doc.add_paragraph()
    p.add_run("Observe and record: ").bold = True
    p.add_run("completion time; hesitations; wrong turns; verbal comments; errors; assistance requested; final state.")
    p = doc.add_paragraph()
    p.add_run("Result fields: ").bold = True
    p.add_run("Completion time ____:____ · Success YES/NO/PARTIAL · Problems (verbatim) · User feedback · Severity 1–4 · Recommended improvement.")

doc.add_heading("7. Severity scale", level=1)
for text in [
    "1 — Cosmetic: the participant notices it but completes the task.",
    "2 — Minor: extra effort or a short detour; task still completed.",
    "3 — Major: task delayed or completed only with a hint.",
    "4 — Critical: task cannot be completed or data/security is at risk.",
]:
    doc.add_paragraph(text, style="List Bullet")

doc.add_heading("8. After each session", level=1)
for text in [
    "Stop the timer, thank the participant, and ask the three debrief questions: What was easiest? What was most confusing? What would you change first?",
    "Transfer the recording to the team drive and rename it with the participant code, not the person's name.",
    "Fill one row per task in USABILITY_RESULTS_TEMPLATE.xlsx. Fill the Session Log sheet once per participant.",
    "Record every severity 3–4 problem in BUG_REPORT.xlsx with the task ID and evidence.",
    "Do not edit the protocol text after sessions start; add observations only in the results workbook.",
]:
    doc.add_paragraph(text, style="List Bullet")

doc.add_heading("9. Evidence to return to the documentation owner", level=1)
for text in [
    "Completed USABILITY_RESULTS_TEMPLATE.xlsx with real times, problems, feedback and severity.",
    "Session Log with participant codes and recording links.",
    "At least one consent confirmation per participant (stored privately, not in Git).",
    "Selected screenshots/clips for the video's usability-testing section.",
    "A one-paragraph summary of the most important findings and recommended fixes.",
]:
    doc.add_paragraph(text, style="List Bullet")

out = OUT / "USABILITY_TEST_PROTOCOL.docx"
doc.save(out)
print("wrote", out, "tasks", len(stories))
