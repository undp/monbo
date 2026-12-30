## MODIFIED Requirements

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

### Requirement: Delete a report

`DELETE /admin/reports/{id}` SHALL replace the report's entry, in place, with the tombstone `{"id": <id>, "deleted": true}` (`admin-deletion`) and SHALL return the country's list. Its id SHALL stay reserved. The report's own fields, its custom fields and their tombstones included, SHALL go with it. Deleting a report SHALL NOT change `fields.json`. On `eudr` it SHALL answer 400. An unknown, deleted or rejected id SHALL answer 404.

#### Scenario: Deleting a report

- **WHEN** a CO admin deletes `organico`, which has the custom field `cert_org`
- **THEN** `reports.json` has `{"id": "organico", "deleted": true}` at its position, `GET /reports?country=CO` doesn't list it, no report lists `cert_org`, and CO's `fields.json` is byte for byte unchanged

#### Scenario: EUDR can't be deleted

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr`
- **THEN** the API answers 400 and nothing is written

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
