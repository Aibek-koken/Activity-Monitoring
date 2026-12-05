# EL-UX-00 shared patterns

| Pattern | Import or selector | Used by | Guidance |
| --- | --- | --- | --- |
| Role shell and contextual header | `WorkspaceLayout` from `frontend/src/components/WorkspaceLayout.tsx` | Every protected role page | Pass `role`, current `title`, `navItems`, optional `backTo/backLabel`. The shell supplies the ink rail, compact mobile navigation, top bar, context line and help. |
| Role navigation | `managerNavigation`, `chiefEditorNavigation`, and `WorkspaceNavItem` | Manager and Chief Editor pages | Main sections remain one navigation action from any role route. Tree entries stay secondary to main sections. |
| Status | `activityStatusLabels`, `statusClassName` from `frontend/src/lib/activity-format.ts`; `.status-pill` | Translator, review and manager views | Always render text; color is supporting. Unknown status is not mapped to a fabricated lifecycle state. |
| Quantity | `displayQuantity` from `frontend/src/lib/work-presentation.ts` | Manager progress metric; reusable for later role views | `null`/missing renders “Unknown”; measured zero renders `0` with its actual unit. Keep translated, remaining and rework quantities separate. |
| Date and business time | `formatDate`, `formatWeekRange`, `formatDateTimeInAlmaty` from `activity-format.ts` | Role pages | Date-only values stay on their calendar day. Instants use Asia/Almaty. |
| URL filter update | `updateFilter` from `work-presentation.ts` | Translator list query and assignment controls | Updates one key while preserving unrelated filters; removing a value clears that key. Detail links retain the serialized query. |
| Data row | `.activity-row`, `.review-queue-row`, `.nav-subrow` in `styles.css` | Existing list and tree views | Ruled rows, clear hover and visible focus; existing mobile row stacking stays in place. |
| Feedback and state | `.inline-error`, `.status-pill`, `.profile-card`, existing page-specific empty/loading sections | All role pages | Keep action error near its control, with retry where the page already provides one. The foundation changes framing and styling without changing backend mutations. |

The token source is `frontend/src/styles.css`. No new dependency was added. This stage keeps the role-specific work surfaces and their story logic in their existing pages for stages 01–03.

## Owner-directive v2 additions

| Pattern | Import or selector | Used by | Guidance |
| --- | --- | --- | --- |
| Page template | `PageTemplate`, `Breadcrumbs`, `BackLink`, `SectionNav`, `SectionHeading` from `components/PageTemplate.tsx` | Every role page | Use `title` (object — section), `breadcrumb`, `backTo/backLabel`, `actions`, `sectionNav`, `summary`. The template renders one h1, the trail, the Back link and the route-backed section nav. |
| Filter bar | `FilterBar`, `FilterField` from `components/FilterBar.tsx`; `.filter-search` | Lists and monitoring pages | One grid, `align-items:end`, visible labels including Search, 40 px controls / 44 px at ≤640. Search field first on mobile. |
| Activity identity | `ActivityLabel`, `StatusBadge` from `components/Presentation.tsx` | Translator, editor queue, PM lists | `<number> · <name>` with project on the second line; status text from `activityStatusLabels`; colour is never the only signal. |
| Data honesty | `NoDataPanel`, `NotReportedRow`, `SummaryStrip` from `components/Presentation.tsx` | PM activity, editor queue, activity progress | No reports → one empty block, no metric cards. Partial → known cards + one “Not reported yet” row. Summary strip = one headline + metrics + optional link. |
| Feedback / Undo | `FeedbackProvider`, `useMutationFeedback`, `notify`, `flash`, `runMutation` from `components/Feedback.tsx` | Every mutation | Pending control + object-naming live region + `data-flash` badge. Use `undo: { mode:'deferred' | 'inverse' }` only where `UNDO_MATRIX.md` allows it. |
| Date example | helper text `Example: 2026-12-31 (year-month-day)` | Date inputs | Native picker stays; no dependency, no custom picker. |
