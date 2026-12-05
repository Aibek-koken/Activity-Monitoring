# Undo matrix (D4a)

Owner-approved capability, 2026-12-05. No new endpoints, migrations or dependencies.

| Story | Mutation | Class | Mechanism | Reason |
| --- | --- | --- | --- | --- |
| US-08/US-10 | Delete notification | DEFERRED | Optimistic removal; `reminderApi.delete` is sent when the 10 s window ends, the message is dismissed, the page is hidden or the route changes. Undo restores the item locally and sends nothing. | Reversible deletion with an existing endpoint. |
| US-17 | Delete mark | DEFERRED | Optimistic removal; DELETE is deferred. Undo restores the mark locally. | Reversible deletion with an existing endpoint. |
| US-27 | Remove supporting translator | DEFERRED | Optimistic removal; DELETE is deferred. Undo restores the team row. | Reversible deletion with an existing endpoint; the server still enforces “no recorded work”. |
| US-09 | Save weekly estimate | INVERSE | Forward PUT commits; Undo PUTs the previous current-week value held in the client. | Existing endpoint accepts the previous value; no invariant is broken. |
| US-18 | Save checking time | INVERSE | Forward PUT commits; Undo PUTs the previous hours. | Existing endpoint accepts the previous non-zero value. |
| US-23 | Save weekly availability | INVERSE | Forward save commits; Undo saves the previous value. | Existing endpoint accepts the previous value. No calendar data is implied. |
| US-24 | Rename project | INVERSE | Forward update commits; Undo sends the previous name. | Existing endpoint accepts the previous name. |
| US-24 | Edit activity details | INVERSE | Forward update commits; Undo sends the previous number/name/dates. | Existing validation still applies; no invariant is broken. |
| US-17 | Edit mark | INVERSE | Forward update commits; Undo updates the mark with the previous comment/replacement/rects. | Existing endpoint accepts the previous payload. |
| US-17 | Record review decision | NONE | No Undo button. | Decision is immutable (invariant 4). |
| US-11 | Finish activity | NONE | No Undo button. | Lifecycle action; inverse would need to unlock records. |
| US-12/S4-A | Weekly/final submission and corrected resubmission | NONE | No Undo button. | Submission creates review history and notifies the editor. |
| US-06/US-07 | Daily record create/edit | NONE | No Undo button. | Edit uses the one-time PM approval flow; creation is work evidence. |
| S4-D | Edit-request approve/decline | NONE | No Undo button. | One-time approval decision. |
| US-27 | Assign/replace responsible translator | NONE | No Undo button. | Assignment history and notifications cannot be removed by an inverse. |
| US-31 | Additional editor assignment, editorial-team save, review transfer | NONE | No Undo button. | Assignment/transfer history and notification; no inverse endpoint. |
| US-24 | Create project / create activity | NONE | No Undo button. | No delete endpoint; creation is the expected outcome. |
| US-08 | Mark read / mark all read | NONE | No Undo button. | Read state only; there is no unread endpoint. |
| US-17 | Add mark | NONE | No Undo button. | Creation is intentional; deletion has Undo through the DEFERRED row above. |
| US-02 | Logout | NONE | No Undo button. | Session action, not a domain mutation. |

Coverage: every row of `MUTATIONS.md` has a class here. A machine coverage test was not added; this table is reviewed by hand for the run. Wanting Undo for a NONE row is a backend backlog item, not a frontend stretch.
