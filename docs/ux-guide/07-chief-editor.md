# Chief Editor target

Jobs: locate assigned project and open versions [US-15–US-16]; review PDF/document, marks, time and one decision [US-17–US-22]; judge whole queue against weekly hours [US-23].

## Screen map and mapping

`Projects / queue → Review workbench → previous cycle` [US-15–US-18]. Keep `/chief-editor` and `/chief-editor/reviews/:id`. Retain project selection because ownership matters, but place a visible “next open version” row above the capacity form when one exists; the project-scoped queue remains below. This uses existing queue data, without a new inbox feature [US-15–US-16, US-23]. Keep the PDF and marks as a single workbench; keep expected time and immutable decision together in the side panel; collapse previous cycles until requested [US-17–US-18].

## Screens

**Projects/queue**: show `ReviewWorkload.openCount`, `knownExpectedHours`, `missingEstimateCount`, `availableWeeklyHours`, `completeForecast`; then project `projectName`/`responsible` and newest-first `ReviewQueueItem` (`activityNumber`, `activityName`, `kind`, `cycleNumber`, `submittedAt`, `expectedCheckingHours`, `annotationCount`). Source: `types/review.ts`, `ChiefEditorDashboardPage.tsx`. Primary action opens the next version. 390px: project/next version precedes capacity editor; filters and pagination remain usable. Unknown estimates are a separate count, never zero hours [US-15–US-16, US-23].

**Review workbench**: identity and version kind/cycle; primary PDF/document pane; linked marks list; expected time; approve or request correction; previous cycles. Source: `ChiefEditorReview`, `ReviewAnnotation` and `ReviewCycleSummary` in `types/review.ts`; `ChiefEditorReviewDetailPage.tsx`. PDF selection/box tools and mark navigation remain; DOCX shows download and textual feedback only. The decision form requires clear feedback/pages when returning and becomes read-only after one saved result. On 390px, document first, marks second, decision third with an obvious jump link to decision; do not hide the result behind PDF controls [US-17–US-22].

## Target path and gaps

Home → project/next version → review = ≤2 actions [US-15–US-16]. After marking, decision action → confirmation/submit = ≤2 [US-17]. Existing queue and review API types contain the needed fields. A complete weekly capacity forecast is not possible while `missingEstimateCount > 0`, so the UI must say the comparison is partial [US-23]. A new cross-project “next version” shortcut can be computed from existing queue data only if the current endpoint allows the required scope; verify before implementation, otherwise retain the current project choice [US-16].
