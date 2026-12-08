View Estimated Total Work — story from the screenshot (US-31)

This archive contains only the files touched for the requested story, not the full EasyLang project. In this project the same feature is tracked as US-33; the screenshot's US-31 number was used to identify the requested feature by title and description. The unrelated Chief Editor assignment story was not included or changed.

Included:
- Existing Activity Progress page updated with a side-by-side actual-vs-estimated volume comparison.
- Focused frontend checks for snapshot total, unavailable historical estimate, no records and real zero.
- Focused backend checks for snapshot + remaining arithmetic and legacy estimates without a snapshot.
- The shared frontend stylesheet containing the new responsive styles. Only the manager-progress rules in that file belong to this change.
- PREVIEW.html is a static visual sample with example values, not a running application.

Calculation shown by the app: saved completed-volume snapshot + remaining volume from the same estimate. Old estimates without a snapshot remain unavailable.

The test, lint, build, database migration, and live-browser checks were not run in the supplied environment because npm, Maven, and Docker were unavailable.
