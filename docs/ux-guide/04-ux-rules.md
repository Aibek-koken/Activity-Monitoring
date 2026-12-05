# Testable UX rules

## First five seconds

- Translator home answers: which activity needs my daily record, which reminder/correction waits, and which action is next [US-03, US-06, US-08, US-13].
- Chief Editor home answers: which version should I review, what project owns it, and how much of my known capacity is committed [US-15–US-16, US-23].
- Manager home answers: which activities are flagged, which people/projects need a decision, and where to open the underlying evidence [US-29, US-34–US-35].

## Interaction budgets

Use the current counts in `02-current-ui-audit.md` as a code-derived baseline. Re-measure in Playwright after implementation: record today ≤3; edit-request initiation ≤4 and approved edit ≤4; estimate from reminder ≤3; weekly upload ≤3; open correction ≤2; editor open next version ≤2; decision after marks ≤2; manager risk ≤1; staffing comparison ≤2; replacement ≤4 [US-05–US-17, US-27–US-30, US-34]. Count clicks/taps/submits, not typing or system waits. Do not remove mandatory file selection, approval or irreversible-decision confirmation to meet a budget [US-07, US-12, US-17].

## Navigation and templates

- Keep one shared top bar and role navigation; main screens reachable within two navigation actions. List → detail → back restores query/filter and scroll where practical [US-02–US-05, US-15–US-16, US-24].
- List template: title and count; search/filter; scannable rows with one primary row action; pagination; loading/empty/error. Detail template: identity/status; essential facts; role action; contextual history [US-03–US-05, US-15–US-16, US-24].
- Work template: activity identity and next action; daily entry or correction; supporting estimate/history. Review template: document, marks, decision and cycles, with decision kept reachable on mobile [US-06, US-09, US-13–US-18].
- Dashboard template: highest-priority risk first, then evidence and drill-down; no decorative KPI without a defined denominator [US-32–US-35].

## Screen hierarchy

At 1440×900 and 390×844, the title, active filters and one next action must appear before the first long history/list block. On manager home, one risk item or explicit “no flagged activities” appears before staffing controls. On editor home, an open version or project choice appears before the editable availability form [US-03, US-16, US-23, US-34].

## Heuristics applied

System status: loading and saved states name the operation on daily entry and review decision [US-06, US-17]. Match to work vocabulary: pages, hours, weekly/final and correction use one glossary [US-09, US-12–US-14]. User control: back retains filters [US-05, US-16]. Consistency: same status labels across three roles [US-02, US-32]. Error prevention: confirm immutable review decisions [US-17]. Recognition over recall: staffing shows other work beside candidate [US-29]. Flexibility: search by number/name [US-05]. Minimalism: hide old histories until requested [US-07, US-17]. Recovery: failed save retains form input and offers retry [US-06, US-17]. Help: contextual page help explains current action [US-02]. Hick's law: one primary action per state on translator detail [US-06, US-09, US-12–US-14]. Fitts's law: primary mobile controls at least 44×44px, adjacent to their context [US-06, US-17].
