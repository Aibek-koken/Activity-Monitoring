# EasyLang Stage 1 environment verification

Statuses are PASS, FAIL, BLOCKED, or NOT RUN. A connected MCP status alone is not counted as a tool-call pass.

| Tool | Configuration | Smoke Test | Status | Evidence | Limitations |
| --- | --- | --- | --- | --- | --- |
| OpenCode + DeepSeek | v2.4.1; `opencode-go/deepseek-v4.1-flash#max` | Fresh independent session read README and used tools | PASS | OpenCode session `ses_da97d6b1effeABavgOTC9hEy3Y`; `evidence/deepseek-playwright-smoke.txt` | Provider credential stays private |
| Lucid MCP OAuth | Project `opencode.json`, remote URL | `opencode mcp list`: connected | PASS | CLI status after owner authorization | Reauthorize with `opencode mcp auth lucid` if expired |
| Lucid search/create/read | Official remote MCP | DeepSeek searched, validated spec, created and fetched named test diagram | PASS | Diagram URL in `ENVIRONMENT_HANDOFF.md`; session `ses_da97af94bffeEw1bsrW5kKg5rZ` | Existing documents untouched |
| Lucid PNG export | Official remote MCP | DeepSeek called PNG export, saved and visually verified 700×200 image | PASS | `evidence/lucid-connectivity-test.png`; same session | Code Mode returned image as `null`; recovery used OpenCode session blob |
| Lucid existing-diagram editing and SVG/PDF export | Official remote MCP | No destructive edit test; no SVG/PDF export tool seen | NOT RUN | Catalog inspection | Do not claim support |
| Playwright MCP | Official `@playwright/mcp@0.0.86`, headless isolated | DeepSeek navigation, snapshot, screenshot, close on example.com; local fixture fill, click, link, console, two isolated role contexts | PASS | `evidence/example-com-smoke.png`, `evidence/deepseek-browser-interactions.txt`, `evidence/deepseek-chief-editor.png` | EasyLang app stopped; network inspection not exercised |
| DOCX/PDF tools | python-docx, Pillow, PyMuPDF, LibreOffice | Generated text/table/diagram DOCX; PDF opened, 21,524 bytes, one page, image and text visible | PASS | `/tmp/easylang-doc-smoke/`; `scripts/docx_pdf_smoke.py` | Temporary test, not final report |
| DeepSeek document tooling | Same toolchain | Independent session generated DOCX/PDF and checked text/size | PASS | `evidence/deepseek-doc-tooling.txt`; session `ses_da97be8f2ffe6BXc4HLCCAtJrT` | Uses installed system Python packages |
| Teacher source accessibility | Unchanged DOCX, 20 PNG pages, three image PDFs, OCR text | SHA match, page counts and OCR text inspected | PASS | `inputs/` paths in handoff | OCR needs page-image cross-check |
| Graphviz | Homebrew `dot` 16.1.2 | Rendered PNG | PASS | `/tmp/easylang-doc-smoke/graphviz.png` | Local fallback |
| Mermaid CLI | Not installed | None | NOT RUN | `mmdc` absent | Use Graphviz or Mermaid source |
| Docker Compose app | Docker CLI/Compose installed | Daemon unavailable; app endpoints refused connection | BLOCKED | CLI and curl audit | Start Docker Desktop before app launch |
| Product tests | Scripts and dependencies present | No full suite run under Stage 1 scope | NOT RUN | `frontend/package.json`, `backend/pom.xml`, `docs/run.md` | Isolated E2E requires disposable cluster |
