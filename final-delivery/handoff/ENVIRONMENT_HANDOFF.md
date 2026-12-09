# EasyLang Stage 1 environment handoff

## Repository and session

- Root: `/Users/kuanyszarylkasyn/Desktop/Edu/SOE 202/soe_202_proj`
- Remote: `git@github.com:Aibek-koken/Activity-Monitoring.git`
- Branch and baseline commit: `main`, `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76`
- Pre-existing local edit: `docs/STATE.md` was modified before Stage 1. Preserve it. Stage 1 did not change product code.
- OpenCode v2.4.1; Codex CLI 0.167.0; macOS ARM64; shell zsh.
- Recent OpenCode session actually used `opencode-go/deepseek-v4.1-flash#max`. The OpenCode Go credential is already stored outside Git. Stage 1 used the same model successfully and did not alter its authorization.

## OpenCode configuration and launch

- Project MCP configuration: `opencode.json` in repository root. It contains only `mcp.servers.lucid` and `mcp.servers.playwright`, without credentials.
- Existing global configurations: `~/.config/opencode/opencode.json` and `opencode.jsonc`; backups before changes: adjacent `*.stage1-backup-20261208`. They were not overwritten. OAuth secrets remain in OpenCode's private state, outside the repository.
- Launch in repository root: `opencode run --standalone --model 'opencode-go/deepseek-v4.1-flash#max' 'YOUR STAGE 2 TASK'`. An independent session with this exact model read project/source files, ran shell commands, called MCP tools, and created evidence files.
- Status: `opencode mcp list`. Reauthorize if required: `opencode mcp auth lucid`. Do not paste OAuth tokens or credentials into prompts or reports.

## MCP capabilities verified and limits

- Lucid URL `https://mcp.lucid.app/mcp`, OpenCode status `connected` after owner authorization. DeepSeek discovered the Lucid catalog, searched for a named document, validated a structured diagram specification, created `EasyLang MCP Connectivity Test`, fetched its metadata/edit URL, and exported a PNG locally. Test diagram: `https://lucid.app/lucidchart/eead90ec-80e7-4108-92ff-b96064bc005e/edit`.
- Lucid catalog exposes search/fetch, structured diagram creation, Mermaid/ERD/sequence/mind-map/org-chart creation, PNG export, metadata and share-link creation. Creation, search, fetch and export invocation were exercised. Editing an existing diagram and SVG/PDF export were not verified; no explicit SVG/PDF export tool was found. A local 700×200 PNG was saved and visually verified at `final-delivery/evidence/lucid-connectivity-test.png`. Code Mode returned the image tool result as `null`, so the session recovered its image blob from OpenCode session storage; this is a client limitation for repeat exports. Use local Graphviz PNG/PDF/SVG output or Mermaid source as fallback.
- Playwright MCP is official `@playwright/mcp@0.0.86`, launched via `npx -y` with `--headless --isolated`. Node 22.22.0 satisfies its Node >=20 requirement. OpenCode status `connected`; DeepSeek opened `https://example.com`, inspected the snapshot, took a screenshot and closed the browser. A second DeepSeek session used a local disposable fixture to fill a form, click Save, navigate by link, capture console errors, take a screenshot, and open separate translator/chief-editor isolated contexts with no shared form state. Network inspection tools are exposed but not exercised. The EasyLang app itself was stopped, so its landing page was not tested. Do not use a personal browser profile.
- Context7 was not added; no new documentation API key or extra MCP server was needed. Local Git and `gh` are present, so GitHub MCP was not added.

## Source materials

- Unchanged source: `final-delivery/inputs/EasyLang_Aibek_Technical_Plan.docx` (SHA-256 `929470db4a7b6628a47bf74c093734118c6ed5962c6437b442d25511c3cb4151`).
- Extracted main text: `final-delivery/inputs/technical-plan-extracted-text.txt`.
- All 20 teacher pages: `final-delivery/inputs/teacher-original-pages/`; OCR text: `teacher-original-pages-ocr.txt`; readable image PDFs: `teacher-original-pdfs/documentation.pdf` (18 pages), `assessment-criteria.pdf` and `presentation-requirements.pdf` (one page each). OCR can misread tables, so verify against page images.
- The final Excel User Stories was not present in this session and must come from the owner.
- `final-delivery/.gitignore` keeps private inputs, local audit/evidence/testing/video material, secrets, dumps, and temporary files outside Git. Review tracked handoff text before committing. `opencode.json` contains no secrets. `.playwright-mcp/` is excluded locally via `.git/info/exclude`.

## Tooling and repeatable commands

- Node v22.22.0, npm 10.9.4, Java 17.0.17, Maven 3.9.11, Python 3.9.6, Docker CLI 28.5.2, Compose v2.40.3, Git 2.51.2, gh 2.96.0, psql 16.12.
- Python `docx`, `openpyxl`, `fitz` (PyMuPDF), and `PIL` (Pillow) import successfully from existing Python; a separate venv was unnecessary. LibreOffice 26.8.3.1 at `/Applications/LibreOffice.app/Contents/MacOS/soffice`, Times New Roman font and poppler `pdfinfo`, `pdftotext`, `pdftoppm` are present. Graphviz `dot` 16.1.2 produced PNG. Mermaid CLI is not installed; Graphviz is the tested fallback.
- Repeat DOCX smoke: `python3 final-delivery/scripts/docx_pdf_smoke.py /tmp/easylang-doc-smoke`; then `/Applications/LibreOffice.app/Contents/MacOS/soffice --headless --convert-to pdf --outdir /tmp/easylang-doc-smoke /tmp/easylang-doc-smoke/smoke.docx`. Verify with `pdfinfo`, `pdftotext`, or `python3 -c 'import fitz; print(fitz.open("/tmp/easylang-doc-smoke/smoke.pdf")[0].get_text())'`. DeepSeek independently repeated the DOCX/PDF command and verified its PDF.
- Local diagram fallback: `dot -Tpng input.dot -o output.png`; `dot -Tsvg` and `dot -Tpdf` are also available formats.

## App and test environment

- App: from root, `docker compose up -d --wait`; from `backend/`, `mvn spring-boot:run`; from `frontend/`, `npm run dev`. Health URL `http://localhost:8080/actuator/health`; web `http://localhost:5173`. Docker Desktop is installed but daemon was stopped at audit. A separate Postgres.app server on `/tmp:5432` accepted connections; do not use it for EasyLang experiments. Compose EasyLang PostgreSQL uses host port 55432.
- Backend Maven dependencies/target and frontend `node_modules` exist. Playwright Chromium binaries are cached. Actual test scripts: `cd backend && mvn test`; `cd frontend && npm test` (`vitest run`), `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run test:e2e:sprint4-isolated`.
- Safe isolated full acceptance route: `cd frontend && npm run test:e2e:sprint4-isolated`. Its launcher creates a disposable PostgreSQL cluster/database and private document root, then tears them down; it requires Postgres.app `initdb`, `pg_ctl`, `createdb` (present). See `docs/run.md`. Do not run state-changing E2E against the shared Compose database.
- No full product tests were run in Stage 1. The app was not running and Docker daemon was stopped; those are launch prerequisites, not product failures.

## Sources for configuration

- OpenCode v2 MCP format and OAuth: https://opencode.ai/docs/mcp-servers
- OpenCode CLI: https://opencode.ai/docs/cli/commands
- Lucid MCP: https://help.lucid.co/hc/en-us/articles/42578801807508-Integrate-Lucid-with-AI-tools-using-the-Lucid-MCP-server
- Microsoft Playwright MCP: https://github.com/microsoft/playwright-mcp
