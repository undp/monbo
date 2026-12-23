## ADDED Requirements

### Requirement: Uploads send the chosen report

Both upload pages SHALL send the chosen report's id as `report` to `POST /farms/parse`, or no `report` while the reports are `null` (loading or failed). The id SHALL be the one chosen when the request starts. When the farms arrive, the flow state SHALL record that id as the loaded farms' report, or none when no `report` was sent (which the API reads as the built-in report). A response that arrives after the user started over or left SHALL record nothing, like the farms themselves. The loaded farms' report SHALL be the one the results, the PDF and the exports use.

When the API refuses the list with `unknown_report` (the chosen report was unpublished or deleted meanwhile), the page SHALL show the refusal's message and keep the list, as for any other refusal.

#### Scenario: The built-in report is sent

- **WHEN** CO's reports are EUDR (`builtin: true`) and `organico`, the user hasn't chosen, and presses the stage 1 upload button
- **THEN** the request carries `report=eudr`, and once the farms arrive the loaded farms' report is EUDR

#### Scenario: The chosen report is sent and recorded

- **WHEN** the user chose `organico` and presses "Elegir capas" on stage 2 with a new list
- **THEN** the request carries `report=organico`, and the loaded farms' report becomes `organico`

#### Scenario: The choice changes while parsing

- **WHEN** the request with `report=organico` is pending and the user chooses EUDR
- **THEN** the farms that arrive are recorded with `organico`

#### Scenario: Reports not loaded

- **WHEN** `GET /reports` failed and the user uploads farms
- **THEN** the request has no `report`, and no loaded farms' report is recorded, which means the built-in one

#### Scenario: The report was unpublished meanwhile

- **WHEN** the admin unpublishes `organico` after the page loaded, and the user uploads with it
- **THEN** the page shows «El tipo de informe «organico» ya no está disponible en CO. Recarga la página y elige otro.» and the list stays
