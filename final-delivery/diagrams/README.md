# EasyLang Diagram Package

Date: 2026-12-08
Code baseline: `09a8c7f56f2e2f0983bb8ad14c18e464bf9b9f76` plus the Stage 2 US-34 fix.

| Diagram | Primary source | Local exports | Description |
| --- | --- | --- | --- |
| System Architecture | Lucid: https://lucid.app/lucidchart/f315ddf7-f6fd-4ae6-bdf6-843bdc0088f4/edit | `system-architecture.png`, `.svg`, `.pdf`, `.dot` | Browser → React/TS → Spring Security → Controllers → Services → JPA → PostgreSQL; private review storage; Flyway; reminder scheduler; legend. |
| ER Diagram | Lucid: https://lucid.app/lucidchart/431ec13c-91c0-4830-a993-e9b910a95eda/edit | `easylang-erd.png`, `.svg`, `.pdf`, `.dot` | All 14 application tables from PostgreSQL/Flyway V15, PK/FK/unique annotations and relationship edges. |
| Document Review Sequence | Lucid: https://lucid.app/lucidchart/c03d6ac3-6764-4e30-b9eb-3c35b3fa5d76/edit | `document-review-sequence.png`, `.puml` | Submission → review marks → return → rework → corrected cycle → approval. |
| Translation Activity Lifecycle | Graphviz source `activity-lifecycle.dot` | `.png`, `.svg`, `.pdf` | DRAFT → ASSIGNED → IN_PROGRESS → FINISHED → UNDER_CHECKING → CORRECTION_REQUIRED → COMPLETED, with weekly-version side path. |
| Cross-role Workflow | Graphviz source `cross-role-workflow.dot` | `.png`, `.svg`, `.pdf` | Project Manager → Translator → Chief Editor → completion, including correction. |
| Use Case Overview | Graphviz source `use-case-overview.dot` | `.png`, `.svg`, `.pdf` | Roles and their stories at a glance; dashed links show cross-role handoffs. |

## Lucid capability notes (honest)

- Lucid **created** the three documents above and returned editable URLs. Creation, ERD generation and sequence
  generation were exercised successfully.
- The Lucid MCP PNG export call returned an image to the conversation but the Code Mode client serialized the
  image content as `null`, so the PNG could not be written to a local path by this client. This is the same
  client limitation recorded in the Stage 1 handoff.
- To keep the deliverable reproducible, the package includes Graphviz/Pillow fallback exports and their sources.
  The Lucid document remains the editable primary source; do not claim the local PNG was exported by Lucid.
- SVG/PDF export is not exposed by the current Lucid MCP catalog. Graphviz produced SVG/PDF locally. The Lucid
  URLs can be opened in a browser and exported manually if a PDF/SVG from Lucid is required.

## Reproduce

```bash
cd final-delivery/diagrams
dot -Tpng system-architecture.dot -o system-architecture.png
dot -Tpng easylang-erd.dot -o easylang-erd.png
dot -Tpng activity-lifecycle.dot -o activity-lifecycle.png
dot -Tpng cross-role-workflow.dot -o cross-role-workflow.png
dot -Tpng use-case-overview.dot -o use-case-overview.png
python3 ../scripts/build_sequence_png.py
```

## Mapping to code

- Architecture layers: `backend/src/main/java/com/easylang/activitymonitoring/{controller,service,repository,model,storage,security,config}`, `frontend/src/App.tsx`, `frontend/src/lib/api.ts`, `compose.yaml`.
- ERD: `backend/src/main/resources/db/migration/V1`–`V15` and the JPA entities in `backend/src/main/java/.../model/`.
- Sequence: `TranslatorProgressService`, `ChiefEditorReviewService`, `ReviewAnnotationService`, `PrivateDocumentStorageService`, `SecurityConfig`.
- Lifecycle: `ActivityStatus`, `TranslatorProgressService`, `ChiefEditorReviewService`.
- Workflow/use cases: `App.tsx` routes and the User Story traceability workbook.

## Legend conventions

- Solid arrow: synchronous request or data flow.
- Dashed arrow: migration, notification, response or side path (read the label).
- Blue: data/platform; purple: application layers; orange: security/reminders; red: private document storage;
  green: translator flow.
- The system is a **layered modular monolith**, not a microservice architecture.
