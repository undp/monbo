## ADDED Requirements

### Requirement: Web loads the selected country's fields

The web SHALL load the selected country's upload fields from `GET /fields` into the flow state whenever a country is selected, including a country restored on page load. Until the response arrives, and after a failure, the fields SHALL be `null`. A failure SHALL be flagged as an error and SHALL NOT affect the layers or the categories. When the country changes, the previous country's fields SHALL be cleared at once, and a response for a previous country SHALL be ignored. The fields SHALL NOT be fetched again on a language change, SHALL NOT be polled, and SHALL NOT be fetched without a selected country. Starting a new analysis SHALL NOT clear them. The web SHALL NOT keep its own copy of the default configuration.

#### Scenario: Country selected

- **WHEN** the user selects CR
- **THEN** the web requests `GET /fields?country=CR` once, and the flow state holds CR's fields

#### Scenario: Country changed while a request is pending

- **WHEN** CR is selected, its fields request is still pending, and the user selects PE
- **THEN** the fields are `null` until PE's response arrives, and CR's late response is ignored

#### Scenario: Request fails

- **WHEN** `GET /fields` fails for the selected country
- **THEN** the fields stay `null`, the error flag is set, and the layers still load

#### Scenario: No polling and no refetch on language change

- **WHEN** a polling interval passes, or the user switches the language
- **THEN** no new fields request is made

### Requirement: Default configuration matches the web's template constants

A web test SHALL check the API's default configuration fixture (`src/test/fixtures/defaultUploadFields.json`) against the template constants in `src/utils/excel.ts`:

- the core and builtin fields, expanded to their template columns in order, SHALL equal `TEMPLATE_COLUMNS`;
- the expanded required fields SHALL equal `EXCEL_MANDATORY_HEADERS`;
- each single-column field's labels SHALL map back to its own column through the template's header matching.

#### Scenario: Template constants drift

- **WHEN** a column is added to `TEMPLATE_COLUMNS` or a mandatory header changes without the API's default changing
- **THEN** the web parity test fails
