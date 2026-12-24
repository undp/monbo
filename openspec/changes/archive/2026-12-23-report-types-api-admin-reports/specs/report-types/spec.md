## ADDED Requirements

### Requirement: List reports for administration

`GET /admin/reports` SHALL return, for the country of the admin's session only:
- every report, EUDR first and then in file order, published or not, each with `id`, `builtin`, `enabled`, `name`, `description` and its effective `fields`;
- whether `reports.json` can be read (`readable`) and its problems (`errors`), including the reports rejected against the catalogue, without the share's path;
- the problems of `fields.json` (`catalogueErrors`). While it has any, the stored reports SHALL be listed with an empty `fields`;
- the cap (`reportsMax`, 10).

#### Scenario: Country without the file

- **WHEN** CO has no `reports.json` and a CO admin calls `GET /admin/reports`
- **THEN** the response lists only EUDR, with `readable: true`, no errors and `reportsMax: 10`

#### Scenario: Unpublished reports are listed

- **WHEN** CO has `organico` with `enabled: false`
- **THEN** `GET /admin/reports` lists it with `enabled: false`, while `GET /reports?country=CO` doesn't

### Requirement: Create a report

`POST /admin/reports` SHALL create a report in the session's country from `name` and `description` (`es` and `en` each). The report SHALL be unpublished (`enabled: false`), SHALL list exactly the core fields in default order (`id`, `producer`, `coordinates`, `area`, `documents`), and SHALL be appended at the end of `reports.json`. The response SHALL be 201 with the report.

The API SHALL make the report's permanent id from the Spanish name, as category ids are made ("Certificación orgánica" → `certificacion_organica`). It SHALL add `_2`, `_3`… when the id is taken by a report of the country, a rejected entry or a tombstone. It SHALL never give `eudr` or `new`. The code that makes category ids SHALL keep giving the same ids.

The route SHALL answer 400 with a coded refusal:
- `reports_cap`, with `params.max` 10, when the country already has 10 reports, EUDR included; unpublished ones count, deleted ones don't;
- `report_name_used`, with `params.report` the other report's id, when either language of the name equals either language of another report's effective name, ignoring case, surrounding spaces and repeated inner spaces.

#### Scenario: Created unpublished with the fixed fields

- **WHEN** a CO admin creates «Certificación orgánica» / "Organic certification"
- **THEN** the response is 201 with id `certificacion_organica`, `enabled: false` and only the five core fields enabled, and `GET /reports?country=CO` doesn't list it

#### Scenario: A deleted id stays reserved

- **WHEN** CO deleted `certificacion_organica` and an admin creates a report with the same Spanish name
- **THEN** the new id is `certificacion_organica_2`

#### Scenario: The cap

- **WHEN** CO has 9 stored reports, one of them unpublished, plus EUDR, and an admin creates another
- **THEN** the API answers 400 with `code` `reports_cap` and `params.max` 10, and `reports.json` is unchanged

#### Scenario: A name already used

- **WHEN** CO has `organico` named «Orgánico» and an admin creates a report named «ORGÁNICO » in Spanish
- **THEN** the API answers 400 with `code` `report_name_used` and `params.report` `organico`

### Requirement: Edit a report's texts

`PUT /admin/reports/{id}` SHALL update a report's `name` and `description`, each optional. Whatever the body leaves out SHALL keep its value. On `eudr` it SHALL store, or replace, the `eudr` entry's name and description, at the start of the file when absent, and SHALL NOT change EUDR's fields. A name SHALL follow the rule of `report_name_used`. An id the country doesn't have, has deleted, or whose entry was rejected SHALL answer 404.

#### Scenario: Renaming the EUDR report

- **WHEN** CO has no `reports.json` and an admin sends `PUT /admin/reports/eudr` with the name «EUDR Colombia» / "EUDR Colombia"
- **THEN** `reports.json` starts with an `eudr` entry holding that name and the built-in description, and `GET /fields?country=CO` is unchanged

#### Scenario: Another country's report

- **WHEN** EC has `organico`, CO has none, and a CO admin sends `PUT /admin/reports/organico`
- **THEN** the API answers 404

### Requirement: Publish or unpublish a report

`PATCH /admin/reports/{id}` with `{"enabled": <bool>}` SHALL publish or unpublish a report of the session's country. On `eudr` it SHALL answer 400, because the EUDR report is always published. An unpublished report SHALL be left out of `GET /reports` and SHALL be refused by the upload (`report-types`, "Uploads are validated against the chosen report").

#### Scenario: Publishing

- **WHEN** an admin sends `PATCH /admin/reports/organico` with `{"enabled": true}`
- **THEN** `GET /reports?country=CO` lists `organico`

#### Scenario: EUDR stays published

- **WHEN** an admin sends `PATCH /admin/reports/eudr` with `{"enabled": false}`
- **THEN** the API answers 400 and nothing is written

### Requirement: Delete a report

`DELETE /admin/reports/{id}` SHALL replace the report's entry, in place, with the tombstone `{"id": <id>, "deleted": true}` (`admin-deletion`) and SHALL return the country's list. Its id SHALL stay reserved. Deleting a report SHALL NOT change `fields.json`. On `eudr` it SHALL answer 400. An unknown, deleted or rejected id SHALL answer 404.

#### Scenario: Deleting a report

- **WHEN** a CO admin deletes `organico`
- **THEN** `reports.json` has `{"id": "organico", "deleted": true}` at its position, `GET /reports?country=CO` doesn't list it, and CO's `fields.json` is byte for byte unchanged

#### Scenario: EUDR can't be deleted

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr`
- **THEN** the API answers 400 and nothing is written

### Requirement: Rules shared by the report admin routes

Every report admin route SHALL act only on the session's country and SHALL take no country. Every write SHALL be one read-modify-write under the store's lock that keeps every entry it doesn't touch exactly as stored: tombstones, rejected entries and unknown keys. A `reports.json` that can't be read, isn't JSON or isn't a list SHALL never be overwritten: every write SHALL answer 409 and say it must be fixed on the share. A body that breaks a shape rule (an empty name, a name over 100 or a description over 1000 characters, an unknown property) SHALL answer 422. Nothing SHALL be written on any refusal. The log line of a write SHALL name only the report id and the country.

#### Scenario: A rejected entry survives a write

- **WHEN** CO's `reports.json` has a rejected entry `sello` with an empty name and an admin creates a report
- **THEN** the `sello` entry is written back unchanged

#### Scenario: Unreadable file

- **WHEN** CO's `reports.json` is not valid JSON and an admin creates a report
- **THEN** the API answers 409 and the file is unchanged
