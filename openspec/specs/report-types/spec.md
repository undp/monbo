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

A report's `fields` SHALL be the report's own fields. It SHALL NOT refer to `fields.json`. Each item SHALL be one of:

- a core field, `{"id": <core id>}`; any other key SHALL be ignored;
- a builtin field: its `id` and optionally the strict flags `enabled` (default `true`), `required` (default `false`) and `in_report` (default `true`) and, only for `region` and `association`, a `label` with `es` and `en` of 1 to 60 characters;
- a custom field of the report, with the shape and rules of a custom field of `fields.json` (`upload-fields`, "Per-country fields file"): its key, `type`, `label`, optional `example` and flags;
- the tombstone of a custom field the report deleted, `{"id": <key>, "deleted": true}` (`admin-deletion`), whose key follows the custom key rules; a core or builtin id SHALL NOT be a tombstone.

Validation SHALL be per entry:
- an invalid entry, or an id repeated in the file (tombstones included), SHALL be rejected alone, with one error naming it, and the other entries SHALL be served;
- a report whose `fields` has an invalid item, repeats an id (tombstones included) or has more than 10 custom fields SHALL be rejected whole, with one error that names the report and the item's id.

A file that is not valid JSON, not a list, or can't be read SHALL serve no stored report. It SHALL be cached while its modification time and size don't change, each problem SHALL be logged once per version, and an I/O error SHALL NOT be cached.

`fields.json` SHALL keep its shape and meaning as the EUDR report's fields (`upload-fields`, "Per-country fields file"). No other report SHALL read it.

#### Scenario: A country without the file

- **WHEN** CO has `fields.json` and no `reports.json`
- **THEN** `GET /reports?country=CO` returns only the EUDR report, whose fields equal `GET /fields?country=CO`

#### Scenario: One invalid report

- **WHEN** CO's `reports.json` has a valid report `organico` and a report `sello` whose `name.es` is empty
- **THEN** `GET /reports?country=CO` lists EUDR and `organico`, not `sello`, and an error names `sello`

#### Scenario: A report with its own custom field

- **WHEN** CO's `organico` lists `{"id": "cert_org", "type": "link", "label": {"es": "Certificado", "en": "Certificate"}}`
- **THEN** `organico`'s fields include `cert_org` with `kind: "custom"`, `type: "link"`, the label «Certificado» and `enabled: true`, and `GET /fields?country=CO` doesn't list `cert_org`

#### Scenario: A report names an unknown field

- **WHEN** CO's `organico` lists `{"id": "lote"}` and nothing else defines `lote` in that item
- **THEN** `organico` is rejected and not listed, and an error names `organico` and `lote`

#### Scenario: A report names a deleted field

- **WHEN** CO's `organico` lists `{"id": "lote", "deleted": true}`
- **THEN** `organico` is listed without `lote` and no error names it

#### Scenario: Too many custom fields in one report

- **WHEN** CO's `organico` lists 11 custom fields
- **THEN** `organico` is rejected and an error names it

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

A report other than EUDR SHALL have these fields, in this order:

1. The fields its `fields` lists, in that order.
   - A core field SHALL keep its fixed flags.
   - A builtin field SHALL take its flags from the report, and `region` and `association` their label from the report or, without one, their default label.
   - A custom field SHALL take its label, type, example and flags from its item.
   - `required` and `in_report` SHALL be effective only while the field is enabled.
2. Then every core field it doesn't list, in default order, with its fixed flags.
3. Then every builtin field it doesn't list, in default order, with its default label and `enabled`, `required` and `in_report` all `false`. These fields are out of the report; they are listed so that every reader finds every builtin field.

It SHALL have no custom field but its own: neither the EUDR report's nor another report's. A tombstone SHALL NOT be a field.

While the report's `productionDate` is disabled, its `productionDateEnd` SHALL be disabled too.

A report's fields SHALL NOT depend on `fields.json`. When `fields.json` is invalid or can't be read, the EUDR report SHALL use the default configuration and every other report SHALL keep its fields.

#### Scenario: A new report has only the fixed fields

- **WHEN** CO's `organico` has no `fields` key and CO's `fields.json` has the enabled custom field `lote`
- **THEN** its enabled fields are exactly `id`, `producer`, `coordinates`, `area` and `documents`, `cropType` is listed with `enabled: false`, and `lote` is not listed

#### Scenario: Labels come from the catalogue

- **WHEN** CO's `fields.json` labels `region` «Departamento» and `organico` lists `{"id": "region", "required": true}`
- **THEN** `organico`'s `region` is labelled «Región», enabled and required

#### Scenario: A report's own region label

- **WHEN** `organico` lists `{"id": "region", "label": {"es": "Provincia", "en": "Province"}}`
- **THEN** `organico`'s `region` is labelled «Provincia» and `GET /fields?country=CO` keeps its own label for `region`

#### Scenario: A broken catalogue hides the other reports

- **WHEN** CO's `fields.json` is invalid and its `reports.json` has a valid, published `organico`
- **THEN** `GET /reports?country=CO` returns the EUDR report on the default configuration and `organico` with its own fields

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

### Requirement: List reports for administration

`GET /admin/reports` SHALL return, for the country of the admin's session only:
- every report, EUDR first and then in file order, published or not, each with `id`, `builtin`, `enabled`, `name`, `description` and its effective `fields`;
- whether `reports.json` can be read (`readable`) and its problems (`errors`), including the reports rejected for their fields, without the share's path;
- the problems of `fields.json` (`catalogueErrors`). While it has any, the EUDR report SHALL be listed on the default configuration, and every other report SHALL be listed with its own fields;
- the cap (`reportsMax`, 10).

#### Scenario: Country without the file

- **WHEN** CO has no `reports.json` and a CO admin calls `GET /admin/reports`
- **THEN** the response lists only EUDR, with `readable: true`, no errors and `reportsMax: 10`

#### Scenario: Unpublished reports are listed

- **WHEN** CO has `organico` with `enabled: false`
- **THEN** `GET /admin/reports` lists it with `enabled: false`, while `GET /reports?country=CO` doesn't

#### Scenario: A broken fields.json

- **WHEN** CO's `fields.json` repeats an id and CO has `organico` with the custom field `cert_org`
- **THEN** `GET /admin/reports` has `catalogueErrors`, and lists `organico` with `cert_org` among its fields

#### Scenario: A report rejected for its fields

- **WHEN** CO's `organico` lists `{"id": "color"}`
- **THEN** `GET /admin/reports` doesn't list `organico`, and one of its `errors` names `color`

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

`DELETE /admin/reports/{id}` SHALL replace the report's entry, in place, with the tombstone `{"id": <id>, "deleted": true, "field_keys": [<key>, ...]}` (`admin-deletion`) and SHALL return the country's list. Its id SHALL stay reserved. `field_keys` SHALL list the keys of the report's custom fields and of its own field tombstones, and those keys SHALL stay taken in the country: no new custom field key SHALL repeat one, and a farm's `attributes` key in the list SHALL be dropped on upload like a key of another report. The report's own fields, its custom fields and their tombstones included, SHALL go with it as fields: no route lists them. Deleting a report SHALL NOT change `fields.json`. On `eudr` it SHALL answer 400. An unknown, deleted or rejected id SHALL answer 404.

#### Scenario: Deleting a report

- **WHEN** a CO admin deletes `organico`, which has the custom field `cert_org`
- **THEN** `reports.json` has `{"id": "organico", "deleted": true, "field_keys": ["cert_org"]}` at its position, `GET /reports?country=CO` doesn't list it, no report lists `cert_org`, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A deleted report's keys stay reserved

- **WHEN** CO's `organico` was deleted with `field_keys` `["cert_org"]`, a CO admin creates a field labelled "Cert org" in the EUDR report, and a farm drawn under `organico` with `cert_org` in its `attributes` is uploaded
- **THEN** the new field's key is `cert_org_2`, and the upload drops `cert_org` instead of answering 400 `unknown_attribute`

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

### Requirement: Writes of a report's fields

Every field admin route of a report (`/admin/reports/{report}/fields`) SHALL write exactly one file:
- `fields.json` for `eudr`;
- for any other report, the report's own entry in `reports.json`: its membership, order and flags, its custom fields' definitions and tombstones, and its labels of `region` and `association`.

No write SHALL touch both files. Each write SHALL be one read-modify-write under the store's lock and SHALL keep every entry it doesn't touch exactly as stored. A write SHALL be rejected with 409, without changing either file:
- for `eudr`, when `fields.json` can't be read, isn't a JSON list or is invalid;
- for any other report, when `reports.json` can't be read;
- for a creation from any report, when `reports.json` can't be read, since the new key must be unique in the country (`upload-fields`, "Create a custom field").

The writes of a report other than EUDR SHALL NOT depend on `fields.json`.

#### Scenario: Flags of another report don't touch the catalogue

- **WHEN** a CO admin makes `cropType` required in `organico`
- **THEN** only `organico`'s entry in `reports.json` changes, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A field created in another report

- **WHEN** a CO admin creates a field from `organico`'s editor
- **THEN** `organico`'s entry holds its definition, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A broken fields.json doesn't block another report

- **WHEN** CO's `fields.json` is invalid and a CO admin patches `cropType` in `organico`
- **THEN** the write succeeds and `fields.json` is unchanged

#### Scenario: A failed second write after a creation

- **WHEN** a CO admin creates a field from `organico`'s editor and writing `reports.json` fails
- **THEN** the API answers 500, `fields.json` is byte for byte unchanged, and `organico` doesn't list the field: there is no second write to leave half done

#### Scenario: Unreadable reports file

- **WHEN** CO's `reports.json` is not valid JSON and a CO admin patches a field of `organico`
- **THEN** the API answers 409 and neither file changes

### Requirement: Uploads are validated against the chosen report

`POST /farms/parse` SHALL take an optional query parameter `report`, a report id matching `^[a-z][a-z0-9_]{0,49}$`, defaulting to `eudr`. A malformed id SHALL answer 422. Each farm SHALL be validated, and its values kept or dropped, against the effective fields that report has in the farm's country, read once per country per request. When the farm's country has no published, valid report with that id (unknown, unpublished, deleted or rejected), the route SHALL answer 400 with the coded refusal `unknown_report`, and nothing about the other farms SHALL be returned. A farm whose report has a field disabled SHALL have that field's values dropped exactly as a disabled field's are today. A key of `attributes` that is a custom field of another report of the country, live or deleted (EUDR included, published or not), and not a custom field of the chosen report SHALL be dropped, not refused, so a farm drawn under another report still uploads. A key that no report of the country has or had SHALL still be refused. The route SHALL NOT store the report id anywhere.

#### Scenario: Without a report

- **WHEN** a client posts farms of CO without `report`
- **THEN** they are validated against CO's EUDR report, exactly as before report types

#### Scenario: A report without production data

- **WHEN** CO's published `organico` doesn't list `productionDate`, `production` or `cropType`, and a farm of CO without any of them is sent with `report=organico`
- **THEN** the response is 200 and the farm has `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` null

#### Scenario: The same farm under EUDR

- **WHEN** the same farm is sent without `report`
- **THEN** the API answers 400 with `field_required` on `productionDate`

#### Scenario: A report's own required field

- **WHEN** CO's published `organico` has the required custom field `cert_org` and a farm without it is sent with `report=organico`
- **THEN** the API answers 400 with `field_required` on `cert_org`

#### Scenario: A field out of the chosen report is dropped

- **WHEN** CO's `lote` is enabled in EUDR, and a farm with `attributes: {"lote": "L-1"}` is sent with `report=organico`
- **THEN** the response is 200 and the farm's `attributes` is `{}`

#### Scenario: Another report's field under EUDR is dropped

- **WHEN** CO's `organico` has the custom field `cert_org`, and a farm with `attributes: {"cert_org": "https://example.org/c.pdf"}` is sent without `report`
- **THEN** the response is 200 and the farm's `attributes` is `{}`

#### Scenario: A key no report knows

- **WHEN** a farm of CO is sent with `attributes: {"color": "red"}` and no report of CO has or had `color`
- **THEN** the API answers 400 with `unknown_attribute`

#### Scenario: A broken fields.json

- **WHEN** CO's `fields.json` is invalid and a farm is sent with `report=organico`, a published report
- **THEN** it is validated against `organico`'s fields

#### Scenario: Malformed report id

- **WHEN** a client posts farms with `report=Organico!`
- **THEN** the API answers 422

### Requirement: Other capabilities read the chosen report's fields

Wherever another capability speaks of a country's upload fields (its `fields.json`, `GET /fields`, "the selected country's fields" or "the country's fields"), for `POST /farms/parse` and for every part of the web that reads them, that SHALL mean the effective fields of the chosen report in that country: the report sent as `report`, or EUDR without one. A scenario of another capability that disables, makes optional or leaves out of the report `productionDate`, `production` or `cropType` SHALL be read as happening in a report other than EUDR, since EUDR keeps them enabled, required and in the report. Wherever another capability speaks of the country's catalogue of custom fields, or of the keys the country deleted, for deciding whether an `attributes` key is unknown, that SHALL mean the custom fields and the deleted keys of every report of the country ("Uploads are validated against the chosen report").

#### Scenario: A disabled production date in another capability

- **WHEN** a scenario of `upload-fields` says "CO's `productionDate` is disabled" and a farm of CO is sent with `productionDate` `soon`
- **THEN** it holds for a CO report that leaves `productionDate` out, sent as `report`; sent without `report`, the farm is refused with `invalid_production_date`, because EUDR's `productionDate` is enabled

#### Scenario: A deleted key of another report

- **WHEN** CO's `organico` deleted `lote` and a farm with `attributes: {"lote": "L-1"}` is sent without `report`
- **THEN** the response is 200 and the farm's `attributes` is `{}`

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

### Requirement: Uploads send the chosen report

Both upload pages SHALL send the chosen report's id as `report` to `POST /farms/parse`, or no `report` while the reports are `null` (loading or failed). The id SHALL be the one chosen when the request starts. When the farms arrive, the flow state SHALL record that id as the loaded farms' report, or none when no `report` was sent (which the API reads as the built-in report). A response that arrives after the user started over or left SHALL record nothing, like the farms themselves. The loaded farms' report SHALL be the one the results, the PDF and the exports use.

When the API refuses the list with `unknown_report` (the chosen report was unpublished or deleted meanwhile), the page SHALL NOT ask the user to reload, because the flow lives in memory and a reload drops the loaded files and drawn farms. It SHALL ask for `GET /reports` again, replace the country's reports with the answer and, because the retired report is no longer listed, fall back to the built-in report as the chosen one (the selector no longer offers the retired report, and the upload list counts as changed so stage 2 parses it again). The loaded files, drawn farms and the list SHALL be kept. The page SHALL show a notice that names the retired report and the built-in report by their names, not by their ids, and says that the retired one is no longer available, that the farms will be checked against the built-in one and that the user can choose another report type. When the new list can't be fetched, the page SHALL show the refusal's message, which also doesn't ask for a reload.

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
- **THEN** the page asks for the reports again, the chosen report becomes EUDR, the selector no longer lists `organico`, and the page shows «El tipo de informe «Orgánico» ya no está disponible. Tus archivos y parcelas siguen cargados y se revisarán con «EUDR»; si prefieres otro tipo de informe, elígelo y vuelve a continuar.», and the loaded files and drawn farms stay

### Requirement: Results use the loaded farms' report

The results of both stages, the farm details, the Excel and GeoJSON exports and every PDF SHALL use the fields of the report the loaded farms were parsed with (`report-types`, "Uploads send the chosen report"), not the report chosen afterwards. Wherever `validation-results`, `territorial-analysis`, `results-export`, `report-generation` or `category-report` speak of the selected country's upload fields for loaded farms or their results, that SHALL mean this report's fields. When no report was recorded, it SHALL be the built-in report. When the recorded report is no longer among the selected country's reports, the fields SHALL be `null`, and each capability SHALL fall back to the default configuration's behaviour as it does while the fields are `null`.

#### Scenario: A report chosen after the analysis

- **WHEN** the farms were parsed with `organico`, whose custom field `cert_org` is in the report, and the user then chooses EUDR on the stage 2 upload page without pressing "Elegir capas"
- **THEN** the farm details, the exports and the report still print `cert_org`, and EUDR's fields are not used

#### Scenario: No report recorded

- **WHEN** the farms were parsed while the reports had not loaded, and the reports then load
- **THEN** the results use the built-in report's fields

#### Scenario: The report is gone

- **WHEN** the farms were parsed with `organico` and the country's reports, loaded again for a new tab of the same flow, no longer include it
- **THEN** the results use the default configuration's behaviour

### Requirement: Report types administration UI

The admin SHALL provide a report types page at `/[locale]/admin/reports`, reachable from the admin sidebar and the header's admin menu as «Informes» / «Reports», that lists the session's country's report types from `GET /admin/reports`, the built-in one first, published or not, one card per report. Each card SHALL show the report's name and description in the admin's language, a chip «EUDR» for the built-in report, a chip «Publicado» / «Published» or «Sin publicar» / «Unpublished», and how many fields it asks for («Pide 8 campos» / «Asks for 8 fields», counting the fields in the report). Each card SHALL offer «Editar campos» / «Edit fields», which opens its editor (`upload-fields`, "Fields administration UI"), a pencil icon button to edit its texts, a publish switch, and a trash icon button (`admin-deletion`). The built-in report's publish switch SHALL be on and off-limits, and it SHALL NOT offer the trash, both with the reason «El informe EUDR siempre está publicado.» / «The EUDR report is always published.» in the tooltip and as the accessible description. Under the list, the page SHALL say that the public app shows the report selector only when the country has more than one published report.

«Nuevo informe» / «New report» SHALL open a form with the name and the description in Spanish and English (name required, 1 to 100 characters; description optional, up to 1000 characters). It SHALL say that the new report starts unpublished, with the fixed fields only, and that its id is made from the Spanish name and can't change. Saving SHALL send `POST /admin/reports`, and the page SHALL open the new report's editor. The pencil SHALL open the same form with the report's texts and send `PUT /admin/reports/{id}` with only what changed. The publish switch SHALL send `PATCH /admin/reports/{id}`. The trash SHALL open the confirmation modal, which names the report, says that a tab already open keeps using it until it validates or reloads and then switches to the EUDR report, that its fields are deleted with it («Sus campos se eliminan con él.» / «Its fields are deleted with it.»), that its id stays reserved and that it can't be undone; confirming SHALL send `DELETE /admin/reports/{id}` and show the list the API returns.

When the country has `reportsMax` report types, «Nuevo informe» SHALL be off-limits with the reason «Llegaste al límite de 10 tipos de informe.» / «You reached the limit of 10 report types.». The coded refusals SHALL be shown with their own sentence: `report_name_used` «Ya hay un informe con ese nombre.» / «There is already a report with that name.» on the name, and `reports_cap` as the limit's sentence. When `GET /admin/reports` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to create, edit, publish or delete reports; `catalogueErrors` SHALL be shown too, saying «El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:» / «Your country's fields file has errors, so the EUDR report uses the default configuration until it is fixed:». A 404 on any write (the report was deleted in another tab) SHALL reload the list.

#### Scenario: The built-in report only

- **WHEN** a CO admin with no `reports.json` opens `/es/admin/reports`
- **THEN** one card shows «Debida diligencia EUDR» with the chips «EUDR» and «Publicado», its publish switch is on and off-limits, it has no trash, and «Editar campos» opens `/es/admin/reports/eudr`

#### Scenario: Create a report

- **WHEN** the admin chooses «Nuevo informe», types «Orgánico» / "Organic" and saves
- **THEN** `createAdminReport` receives the names and the empty descriptions, and the browser opens `/es/admin/reports/organico`

#### Scenario: Publish it

- **WHEN** the admin turns on the publish switch of `organico`
- **THEN** `setAdminReportEnabled` receives `organico` and `true`, and the card shows «Publicado»

#### Scenario: A name in use

- **WHEN** the admin creates a report named «Debida diligencia EUDR»
- **THEN** the form shows «Ya hay un informe con ese nombre.» under the name and stays open

#### Scenario: Cap reached

- **WHEN** CO has 10 report types
- **THEN** «Nuevo informe» can't be used and says «Llegaste al límite de 10 tipos de informe.»

#### Scenario: Delete a report

- **WHEN** the admin opens the delete modal of `organico` and chooses «Eliminar»
- **THEN** the modal said «Sus campos se eliminan con él.», `deleteAdminReport` receives `organico` and the page shows the returned list without it

#### Scenario: A broken fields file

- **WHEN** `GET /admin/reports` answers with `catalogueErrors: ["fields.json: bad field"]`
- **THEN** the page shows «El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:» and the error

#### Scenario: Sidebar

- **WHEN** a CO admin opens any admin page in Spanish
- **THEN** the sidebar lists «Capas», «Categorías», «Informes» and «Uso», and no «Campos»

