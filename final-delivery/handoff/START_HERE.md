# EasyLang Final Delivery — Start Here

Project root: `/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj`
Final delivery date: 2026-12-08
Baseline commit: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` + Stage 2 US-34 fix (working tree; not pushed)

## If you are continuing the work

1. Read `../PROGRESS.md` and `SESSION_HANDOFF.md`.
2. Read `../reports/REMAINING_BLOCKERS.md` — three P0 submission blockers remain (public URL, public mock-up URL,
   real human usability results).
3. Read `../reports/FINAL_DELIVERY_REPORT.md` and `../reports/FINAL_SUBMISSION_CHECKLIST.md`.
4. Read `../testing/FINAL_TESTING_SUMMARY.md` for exact test status, including the one remaining red E2E flow.
5. Start the app with `docker compose up -d --wait`, `cd backend && mvn spring-boot:run`,
   `cd frontend && npm run dev`; verify `http://localhost:8080/actuator/health` and `http://localhost:5173`.

## Key artifacts

- Audit: `../audit/BASELINE_REPORT.md`, `../audit/USER_STORY_TRACEABILITY.xlsx`.
- Documentation: `../documentation/EasyLang_Final_Documentation.pdf` (53 pages, 4.56 MB), DOCX and compliance
  matrix. The PDF is a **review draft** until the public URLs and human usability results are added.
- Diagrams: `../diagrams/README.md` and `DIAGRAM_INDEX.xlsx` (Lucid URLs + local exports).
- UI: `../mockups/UI_DESIGN_CATALOG.md`, `MOCKUP_INDEX.xlsx`, `repository/index.html`.
- Testing: `../testing/TEST_PLAN.md`, `ACCEPTANCE_TEST_CASES.xlsx`, `USABILITY_TEST_PROTOCOL.docx`,
  `HUMAN_TESTER_HANDOFF.md`, logs/screenshots.
- Video: `../video-materials/VIDEO_TEAM_HANDOFF.md`.
- Aidos review: `AIDOS_REVIEW_HANDOFF.md`.

## Environment notes

- OpenCode Lucid and Playwright MCP are configured; see `ENVIRONMENT_HANDOFF.md` and
  `ENVIRONMENT_VERIFICATION.md`. Do not paste OAuth tokens into prompts or reports.
- Docker Desktop must be running; PostgreSQL is published on host port 55432.
- State-changing browser tests must use the isolated runner, not the shared demo database.
- `origin/main` is two commits ahead with a large CSS deletion; do not merge without owner review.
- Do not commit secrets, real client documents, or invented usability results.
