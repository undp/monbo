# report-types Specification

## Purpose
TBD - created by archiving change report-types-api-read. Update Purpose after archive.
## Requirements
### Requirement: Per-country reports file

A country in the per-country layout MAY have `<CC>/reports.json`, a JSON list of report entries and tombstones. A report entry SHALL have:

- `id` matching `^[a-z][a-z0-9_]{0,49}$`;
- `name`, with `es` and `en` of 1 to 100 characters;
- `description`, with `es` and `en` of 0 to 1000 characters;
- optionally `enabled` (default `true`);
- optionally `fields` (default: the core fields in default order).

Values SHALL be strict (`"true"` is not a flag) and unknown keys SHALL be ignored.

Each item of `fields` SHALL have an `id` and MAY have the strict flags `enabled` (default `true`), `required` (default `false`) and `in_report` (default `true`). A `label`, `type` or `example` on it SHALL be ignored.

Validation SHALL be per entry:
- an invalid entry, or an id repeated in the file (tombstones included), SHALL be rejected alone, with one error naming it, and the other entries SHALL be served;
- a report whose `fields` names an id that is not core, builtin, or a live custom field of the country's `fields.json` SHALL be rejected whole;
- so SHALL a report whose `fields` repeats an id;
- an id that `fields.json` holds as a tombstone SHALL be dropped from the report without an error.

A file that is not valid JSON, not a list, or can't be read SHALL serve no stored report. It SHALL be cached while its modification time and size don't change, each problem SHALL be logged once per version, and an I/O error SHALL NOT be cached.

`fields.json` SHALL keep its shape and meaning: it is the country's field catalogue (custom field definitions and the `region` and `association` labels) and the EUDR report's order and flags.

#### Scenario: A country without the file

- **WHEN** CO has `fields.json` and no `reports.json`
- **THEN** `GET /reports?country=CO` returns only the EUDR report, whose fields equal `GET /fields?country=CO`

#### Scenario: One invalid report

- **WHEN** CO's `reports.json` has a valid report `organico` and a report `sello` whose `name.es` is empty
- **THEN** `GET /reports?country=CO` lists EUDR and `organico`, not `sello`, and an error names `sello`

#### Scenario: A report names an unknown field

- **WHEN** CO's `organico` lists `{"id": "color"}` and CO's `fields.json` has no field and no tombstone `color`
- **THEN** `organico` is rejected and not listed

#### Scenario: A report names a deleted field

- **WHEN** CO's `fields.json` has the tombstone `{"id": "lote", "deleted": true}` and `organico` lists `{"id": "lote"}`
- **THEN** `organico` is listed without `lote` and no error names it

#### Scenario: Unreadable file

- **WHEN** CO's `reports.json` is not valid JSON
- **THEN** `GET /reports?country=CO` returns only the EUDR report and the API logs the problem once for that version of the file

### Requirement: Built-in EUDR report

Every country SHALL have a report with id `eudr` and `builtin: true`, first in every list. Its fields SHALL be the country's effective `fields.json` fields. It SHALL always be enabled.

Its name SHALL be «Debida diligencia EUDR» / "EUDR due diligence", and its description «Los datos que pide el Reglamento europeo de deforestación (EUDR): fecha de producción, producción y tipo de cultivo.» / "The data the EU Deforestation Regulation (EUDR) asks for: production date, production and crop type.".

A valid stored entry with id `eudr` SHALL override only its name and description. Its `enabled` and `fields` SHALL be ignored. When the stored `eudr` entry is invalid, the built-in texts SHALL be used and an error SHALL name it. A tombstone with id `eudr` SHALL be an error and SHALL NOT remove the report.

#### Scenario: Built-in texts

- **WHEN** CO has no `reports.json`
- **THEN** the EUDR report's name is «Debida diligencia EUDR» / "EUDR due diligence" and `builtin` is true

#### Scenario: Stored texts win

- **WHEN** CO's `reports.json` has `{"id": "eudr", "name": {"es": "EUDR Colombia", "en": "EUDR Colombia"}, "description": {"es": "", "en": ""}, "enabled": false}`
- **THEN** CO's EUDR report is named «EUDR Colombia» and is still listed

#### Scenario: EUDR can't be deleted by hand

- **WHEN** CO's `reports.json` has `{"id": "eudr", "deleted": true}`
- **THEN** CO still has the EUDR report and an error names the entry

### Requirement: Effective fields of a report

A report other than EUDR SHALL have every field of the country's catalogue exactly once, in this order:

1. The fields its `fields` lists, in that order.
   - A core field SHALL keep its fixed flags.
   - A builtin or custom field SHALL take its label (and a custom field its type and example) from `fields.json`, and its flags from the report. `required` and `in_report` SHALL be effective only while the field is enabled.
2. Then every catalogue field it doesn't list, in catalogue order. Core fields SHALL be enabled with their fixed flags. Builtin and custom fields SHALL have `enabled`, `required` and `in_report` all `false`.

While the report's `productionDate` is disabled, its `productionDateEnd` SHALL be disabled too.

When `fields.json` is invalid or can't be read, no report other than EUDR SHALL be served, and EUDR SHALL use the default configuration.

#### Scenario: A new report has only the fixed fields

- **WHEN** CO's `organico` has no `fields` key
- **THEN** its enabled fields are exactly `id`, `producer`, `coordinates`, `area` and `documents`, and `cropType` is listed with `enabled: false`

#### Scenario: Labels come from the catalogue

- **WHEN** CO's `fields.json` labels `region` «Departamento» and `organico` lists `{"id": "region", "required": true}`
- **THEN** `organico`'s `region` is labelled «Departamento», enabled and required

#### Scenario: A broken catalogue hides the other reports

- **WHEN** CO's `fields.json` is invalid and its `reports.json` has a valid `organico`
- **THEN** `GET /reports?country=CO` returns only the EUDR report, on the default configuration

### Requirement: Public reports route

`GET /reports?country=CC` SHALL be public and SHALL return the country's enabled reports that pass validation, EUDR first and then in file order. Each SHALL carry:
- `id` and `builtin`;
- `name` and `description`, each with `es` and `en`;
- `fields`, in the shape and order of `GET /fields`.

Every property SHALL be required in the OpenAPI schema. A malformed country code SHALL answer 422. A country that isn't registered or is disabled, and every country in the flat layout, SHALL get only the EUDR report on the default configuration. The route SHALL NOT answer 500 because of a country's `fields.json` or `reports.json`.

#### Scenario: A disabled report is not listed

- **WHEN** CO's `reports.json` has `organico` with `enabled: false` and `sello` enabled
- **THEN** `GET /reports?country=CO` lists EUDR and `sello`

#### Scenario: Malformed country

- **WHEN** `GET /reports?country=co` is called
- **THEN** the API answers 422

#### Scenario: Contract

- **WHEN** the OpenAPI document is generated
- **THEN** `/reports` declares a response of a list of `UploadReport` whose `fields` items are discriminated by `kind`, with every property required

