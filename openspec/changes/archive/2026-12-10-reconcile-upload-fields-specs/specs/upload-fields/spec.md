## MODIFIED Requirements

### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `productionDate`, `productionDateEnd`, `production` (quantity and unit), `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `cropType`. Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer`, `productionDate`, `production`, `coordinates` and `cropType`, not required for `id`, `productionDateEnd` and `area`.
- **builtin**: `region`, `association` and `documents` (three document name/link pairs). Each SHALL have `enabled`, `required` and `in_report`.
- **custom**: a field created by a country's admin, identified by its `key`.

The order of the list SHALL be the order of the template's columns and of the Excel export's columns. In the report and the GeoJSON export, the core data, `region` and `association` keep a fixed place, and the custom fields follow the list's order; the farm details show the configurable fields in the list's order. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the eight core fields and three builtin fields are each present exactly once, and no field has a `visibleInTable` property


### Requirement: Web loads the selected country's fields

The web SHALL load the selected country's upload fields from `GET /fields` into the flow state whenever a country is selected, including a country restored on page load. Until the response arrives, and after a failure, the fields SHALL be `null`. A failure SHALL be flagged as an error and SHALL NOT affect the layers or the categories. When the country changes, the previous country's fields SHALL be cleared at once, and a response for a previous country SHALL be ignored. The fields SHALL NOT be fetched again on a language change, SHALL NOT be polled, and SHALL NOT be fetched without a selected country. Starting a new analysis SHALL NOT clear them. The web SHALL NOT get a country's configuration from anywhere else. While the fields are `null`, each capability that reads them states its own fallback: the manual form, the exports and the report fall back to the default configuration's behaviour.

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


