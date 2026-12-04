# UX refactor decisions

## EL-UX-00

- Keep Inter, as required by `docs/DESIGN.md`; use its weight and spacing for hierarchy. The signature is a continuous dark ink navigation rail beside a pale editorial work sheet, with teal reserved for state and action.
- Keep the existing route hierarchy and role-specific page forms. Add one shared context line to the shell so nested and main views have a consistent location cue.
- Remove the duplicate top-bar navigation toggle. The sidebar control remains keyboard accessible and resolves the baseline ambiguous-button test.
- Keep `null` as unknown in the new quantity presentation helper; never turn it into zero. Existing role pages still contain older formatters and will be reconciled when their role work is refined.
- Freeze the before capture behind `UX_CAPTURE_BASELINE=1`; the normal browser gate cannot overwrite it.
