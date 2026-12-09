# Aidos Review Handoff — EasyLang Final Documentation

Date: 2026-12-08
Reviewer role: independent Documentation Reviewer (not an author)
Verified build: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix
Working tree: `/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj`

## 1. What to review

| Artifact | Path | Status |
| --- | --- | --- |
| Editable report | `final-delivery/documentation/EasyLang_Final_Documentation.docx` | Ready for review |
| PDF report | `final-delivery/documentation/EasyLang_Final_Documentation.pdf` | Ready for review (review draft until public URLs and human usability results are added) |
| Template-named PDF copy | `final-delivery/documentation/Project 3 documentation - 01P.pdf` | Prepared from the course file naming; confirm the Practice Group before Moodle upload |
| Compliance matrix | `final-delivery/documentation/DOCUMENTATION_COMPLIANCE_MATRIX.xlsx` | Ready |
| Traceability | `final-delivery/audit/USER_STORY_TRACEABILITY.xlsx` | 40 rows / 36 unique stories |
| Diagrams | `final-delivery/diagrams/README.md` and `DIAGRAM_INDEX.xlsx` | Lucid URLs + local exports |
| Testing | `final-delivery/testing/` | Full package; human usability PENDING |
| Mockups | `final-delivery/mockups/UI_DESIGN_CATALOG.md` | Local gallery; public URL BLOCKED |
| Video materials | `final-delivery/video-materials/` | Ready for the video team |

## 2. Required eight sections

1. Project Requirements Specification — `§1`
2. Project Main Functions (Annotated Task List) — `§2`
3. Project System Architecture — `§3`
4. Project Data Modeling — `§4`
5. Project UI Design — `§5`
6. Project Software Development Code — `§6`
7. Project Software Testing — `§7`
8. Project Software Maintenance — `§8`

Every section starts on a new page. References and Appendices follow Section 8.

## 3. What is verified

- 122 backend tests (116 passed, 0 failed/errors, 6 PostgreSQL-profile skips).
- 130 frontend tests passed; lint 0 errors; production build passed.
- Isolated PostgreSQL acceptance 3/3; isolated Playwright cross-role result is in
  `testing/FINAL_TESTING_SUMMARY.md`.
- Authentication, CSRF, role isolation, private document access, review cycles, corrections, manager staffing,
  progress and monitoring are mapped to code and tests in the traceability workbook.
- US-34 volume reporting is fixed and tested: pages-only across Manager and Translator, with rework kept as a separate page count.
- Diagrams match Flyway V15 and the current routes; the system is called a layered modular monolith, not
  microservices.

## 4. Known limitations and non-claims

- Public working URL: **not available**; localhost only. This is a submission blocker.
- Public mock-up repository: **not published**; local gallery only. This is a submission blocker.
- Human Usability Testing: **PENDING HUMAN TESTING**; no participant names, times or feedback are invented.
- DOCX in-app annotation: **not implemented**; DOCX is download-only by design.
- Non-page rework: **not implemented**; rework is page-based.
- Closed Chief Editor history: direct URL only, no browsable archive.
- No production SLA, load test, penetration test or availability guarantee.
- PDF font: the DOCX uses Times New Roman 12 pt; LibreOffice on macOS embedded the metric-compatible Liberation
  Serif. If the course checks the embedded font name, export from Microsoft Word or install/use a converter that
  embeds Times New Roman. This is disclosed in the compliance matrix.

## 5. Manual checks requested from Aidos

1. Open the PDF and confirm all eight section headings start on a new page.
2. Confirm every figure/table is readable and not cut at the page edge; check the architecture and ERD pages.
3. Confirm the TOC page numbers match the rendered PDF.
4. Spot-check five User Stories in the traceability workbook against the report and code paths.
5. Confirm the report does not claim a public URL, public mock-up link or human usability result.
6. Confirm the PDF is ≤20 MB and opens without a password.
7. Check English grammar and consistent terminology (Translator, Chief Editor, Project Manager).
8. Confirm no password, token, personal email or real client document appears.
9. Confirm the report filename/group is correct for Moodle (owner confirmation required).
10. Review the known-limitations list and mark any statement that needs stronger evidence.

## 6. How to return feedback

Use one row per finding in `final-delivery/documentation/AIDOS_REVIEW_FINDINGS.xlsx` (template included) or send a
numbered list with:

- page number / section;
- quoted sentence or screenshot;
- problem (accuracy, formatting, missing evidence, grammar);
- severity (blocker / should-fix / optional);
- suggested correction.

Do not edit the DOCX directly; the documentation owner will apply accepted changes and re-export the PDF so the
page numbers and compliance matrix remain consistent.

## 7. Reproduction quick start

```bash
cd "/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj"
docker compose up -d --wait
cd backend && mvn spring-boot:run
cd frontend && npm run dev
```

Open `http://localhost:5173`; health at `http://localhost:8080/actuator/health`. Demo password and accounts are in
`final-delivery/testing/HUMAN_TESTER_HANDOFF.md`; do not put them in a public document.

## 8. Review status

The document is a **review draft**. It becomes final only after:

- the owner confirms Project 3 / Practice Group and the submission filename;
- a public working URL is deployed or the teacher accepts a local demonstration;
- the public mock-up repository is published and checked from a private browser;
- real usability results are filled in and Section 7.6 is updated;
- the video team returns the YouTube link.
