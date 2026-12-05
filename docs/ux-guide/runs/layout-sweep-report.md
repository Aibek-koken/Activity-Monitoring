# Layout sweep report — owner-directive v2

Date: 2026-12-05 · Browser: system Google Chrome through Playwright · widths: 1440×900, 1024×768, 390×844.

## Method

For every route below the page was loaded with the demo data, allowed to settle (`networkidle` + 700 ms), then:

- `document.documentElement.scrollWidth - clientWidth` was measured;
- the number of `<h1>` elements was recorded;
- the old top-bar title selector (`.app-topbar__title`, `.workspace-topbar__title`) was checked.

Every screenshot is at `docs/ux-guide/screens-after/v2/`.

## Result

- **58 route/width combinations measured.**
- **Horizontal overflow:** 1 finding, fixed, rechecked to 0.
  - `/project-manager/projects/15/team` at 1024 px: 129 px overflow from the four-column `.manager-editor-row` grid. The 2-column breakpoint was moved from 960 px to 1200 px; recheck at 1024 px = 0.
- **Exactly one h1:** yes on every measured route (see `results` in the temporary sweep output; representative h1s below).
- **Top-bar page title:** absent on every route.
- **Mobile navigation:** toggle 44×44, sidebar 320 px, focus moves to the first nav item and returns to “Open navigation” on Escape.
- **Decision sheet:** opens from the sticky bar at 390 px; DOM order is Close actions → Marks → Expected time → Decision; sheet height 709 px.

## Representative h1s

| Route | h1 |
| --- | --- |
| `/translator` | Assigned activities |
| `/translator/activities/1/overview` | Privacy policy translation — Overview |
| `/translator/activities/1/daily` | Privacy policy translation — Daily record |
| `/translator/activities/1/estimate` | Privacy policy translation — Weekly estimate |
| `/translator/activities/1/versions` | Privacy policy translation — Versions |
| `/chief-editor` | Review queue |
| `/chief-editor/workload` | Workload |
| `/chief-editor/projects` | My projects |
| `/chief-editor/reviews/31` | Accessibility alt texts — Cycle 1 |
| `/project-manager` | Manager command center |
| `/project-manager/projects` | Projects |
| `/project-manager/progress` | Activity monitoring |
| `/project-manager/staffing` | Staffing |
| `/project-manager/requests` | Daily record edit requests |
| `/project-manager/projects/15` | Annual Report 2026 — Activities |
| `/project-manager/projects/15/team` | Annual Report 2026 — Editorial team |
| `/project-manager/projects/15/activities/new` | Annual Report 2026 — New activity |
| `/project-manager/projects/43/activities/172` | Patient onboarding guide — Progress |
| `…/172/estimates` | Patient onboarding guide — Estimate history |
| `…/172/assignment` | Patient onboarding guide — Assignment |

## Not covered by this automated sweep

- Sibling-control top/height deltas and clipped-text-without-title were spot-checked visually, not asserted across every route.
- 44 px touch targets were measured on the shell toggle and filter controls; a full per-route bounding-box assertion remains in BACKLOG.
- Loading/empty/error states were exercised in unit tests, not recaptured for every route.
