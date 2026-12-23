## ADDED Requirements

### Requirement: The web keeps the chosen report

The flow state SHALL keep the report chosen for the flow, by id, starting with the built-in report (`builtin: true`). The web SHALL NOT keep its own copy of the built-in report's id. The chosen report SHALL be the one whose id is kept, or the built-in one when the kept id is not among the selected country's reports (a country change, or no choice yet). A refresh drops it, like the rest of the flow. "Empezar de nuevo" and starting a new analysis SHALL reset it to the built-in report.

Choosing a report other than the current one SHALL count as a change of the upload list. When the loaded farms were parsed with another report, stage 2's "Elegir capas" SHALL parse the list again, with the same confirmation it asks before dropping an analysis, instead of keeping them.

The flow state SHALL also keep the report the loaded farms were parsed with, by id, with no id meaning the built-in report. "Empezar de nuevo" and starting a new analysis SHALL clear it.

#### Scenario: The default is the built-in report

- **WHEN** CO's reports are EUDR (`builtin: true`) and `organico`, and the user hasn't chosen
- **THEN** the chosen report is EUDR and the upload fields are EUDR's

#### Scenario: A choice that the new country doesn't have

- **WHEN** the user chose `organico` in CO and, before any analysis, switches to EC, which has no `organico`
- **THEN** the chosen report is EC's built-in one

#### Scenario: A choice after the farms were parsed

- **WHEN** the user's farms were parsed with EUDR on stage 2, the user chooses `organico` on the stage 2 upload page and presses "Elegir capas"
- **THEN** the list is parsed again instead of keeping the farms, after the confirmation stage 2 asks before dropping an analysis

#### Scenario: Starting over

- **WHEN** the user chose `organico`, loaded farms and presses "Empezar de nuevo"
- **THEN** the chosen report is the built-in one again and no loaded farms' report is kept
