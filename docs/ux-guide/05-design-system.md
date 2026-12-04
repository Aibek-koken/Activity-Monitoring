# Shared design system contract

Source tokens: `frontend/src/styles.css` and `docs/DESIGN.md`; retain semantic variables and Inter. Shared files change only in implementation Sprint 0 [US-02].

| Component | Rule and states | Story |
| --- | --- | --- |
| Activity row/table | Number + name + project, state and role first; row opens detail; mobile becomes labelled stacked row, no horizontal page overflow | [US-03–US-05, US-24, US-32] |
| Search/filter | Number/name search; selected filters visible and URL-backed; Clear restores default | [US-05, US-16, US-24] |
| Status badge | One plain-language label for each backend status; color is secondary | [US-04, US-11–US-14, US-32] |
| Metric | Label, unit, time basis and data completeness; `—`/“Not reported” for unknown, `0` for measured zero | [US-23, US-32–US-36] |
| Form | Persistent labels, inline validation, disabled reason and retained input on failure | [US-01, US-06–US-07, US-09, US-18, US-24] |
| Dialog | Use for confirmation of review decision or edit approval; focus enters dialog, Escape/cancel returns safely | [US-07, US-17, US-30–US-31] |
| Feedback | Inline for field/action errors; short status for saved result; final submission receipt remains explicit | [US-06, US-12, US-14, S4-F] |

## Vocabulary and formatting

Use “daily record”, “remaining pages”, “rework pages”, “weekly version”, “final version”, “Chief Editor”, “responsible translator”, and “additional editor” consistently [US-06, US-09, US-12–US-17, US-27, US-31]. Show people by full name, initials as secondary [US-27–US-29]. Display activity number and name together; do not fabricate a project-number prefix when the API does not return it [US-04–US-05]. Render decimal pages without false rounding, hours/minutes legibly, and `volumeUnit` on manager aggregates; do not sum different units [US-06, US-32–US-36]. Convert instants and week labels to Asia/Almaty; do not reinterpret date-only values through UTC [US-07, US-09–US-10].

## Responsive and accessibility

Check 1440, 1024, 390 and 360px. At 390px, translator entry/upload/correction and editor queue/decision stay fully operable; tables stack into labelled rows, the review document may fit width with marking optimized for larger screens [US-06, US-12–US-17, US-29]. Controls have at least 44×44px touch targets where feasible. Meet WCAG 2.2 AA text contrast, visible 3px focus, keyboard access and labels; respect reduced motion [US-01–US-02, US-06, US-17]. Every view has loading, empty, error/retry, success, disabled and read-only treatment where applicable [US-03–US-35].
