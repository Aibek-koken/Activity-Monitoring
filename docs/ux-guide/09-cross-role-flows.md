# Cross-role consistency

| Flow | Visible handoff and preserved rule | Story |
| --- | --- | --- |
| Manager assigns → translator records | Activity number/name, responsible role and status match; only backend-authorized assignment appears to translator | [US-02–US-06, US-24, US-27] |
| Translator estimates → manager monitors | Responsible translator's activity-level remaining estimate and manager estimated-total snapshot use the same unit/week; missing estimate remains unknown | [US-09–US-10, US-32–US-34, US-36] |
| Translator sends weekly/final → editor reviews | Kind and cycle match on receipt, queue, detail and history; weekly remains active, final follows finish | [US-11–US-12, US-16–US-17, S4-A, S4-F] |
| Editor returns → translator corrects | Marks, feedback and correction page numbers match; rework reduces only its own outstanding amount | [US-13–US-14, US-17, S4-B] |
| Editor approves → manager observes | Immutable decision and current activity state agree; no UI-only approval | [US-17, US-19, US-22, US-32] |
| Translator requests old-record edit → manager decides → translator edits once | Request reason and decision remain traceable; pending/approved/used states are distinct | [US-07, S4-C, S4-D] |

For each flow, verify list/detail navigation retains context and role-specific status labels use one glossary. Do not infer whole-activity completion from one translator's logged volume [US-04, US-06, US-32].
