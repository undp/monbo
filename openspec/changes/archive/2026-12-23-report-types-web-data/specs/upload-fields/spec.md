## MODIFIED Requirements

### Requirement: Web loads the selected country's fields

The web SHALL load the selected country's report types from `GET /reports` into the flow state whenever a country is selected, including a country restored on page load. The selected country's upload fields SHALL be the fields of the report chosen for the flow (see `report-types`, "The web keeps the chosen report"): the built-in report's until the user chooses another. Until the response arrives, and after a failure, the reports and the fields SHALL be `null`. A failure SHALL be flagged as an error and SHALL NOT affect the layers or the categories. When the country changes, the previous country's reports SHALL be cleared at once, and a response for a previous country SHALL be ignored. The reports SHALL NOT be fetched again on a language change, SHALL NOT be polled, and SHALL NOT be fetched without a selected country. Starting a new analysis SHALL NOT clear them. The web SHALL NOT get a country's configuration from anywhere else, and SHALL NOT call `GET /fields`. While the fields are `null`, each capability that reads them states its own fallback: the manual form, the exports and the report fall back to the default configuration's behaviour.

#### Scenario: Country selected

- **WHEN** the user selects CR
- **THEN** the web requests `GET /reports?country=CR` once, and the flow state holds CR's reports and the built-in report's fields

#### Scenario: Country changed while a request is pending

- **WHEN** CR is selected, its reports request is still pending, and the user selects PE
- **THEN** the reports and the fields are `null` until PE's response arrives, and CR's late response is ignored

#### Scenario: Request fails

- **WHEN** `GET /reports` fails for the selected country
- **THEN** the reports and the fields stay `null`, the error flag is set, and the layers still load

#### Scenario: No polling and no refetch on language change

- **WHEN** a polling interval passes, or the user switches the language
- **THEN** no new reports request is made
