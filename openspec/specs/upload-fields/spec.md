# upload-fields Specification

## Purpose
TBD - created by archiving change add-upload-fields-registry. Update Purpose after archive.
## Requirements
### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `documents` (three document name/link pairs). Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer` and `coordinates`, not required for `id`, `area` and `documents`.
- **builtin**: `productionDate`, `productionDateEnd`, `production` (quantity and unit), `cropType`, `region` and `association`. Each SHALL have `enabled`, `required` and `in_report`. Only `region` and `association` SHALL have a label of their own; the other builtin fields SHALL keep their default labels. In the EUDR report (`fields.json`), `productionDate`, `production` and `cropType` are the EUDR minimum: they SHALL always be enabled, required and in the report, whatever their stored flags, which SHALL be ignored without making the file invalid. In every other report each builtin field SHALL take that report's flags and, for `region` and `association`, that report's label (see `report-types`, "Effective fields of a report"). A builtin field MAY be out of a report: it is then listed disabled.
- **custom**: a field created by a country's admin in one report, identified by its `key`. It SHALL belong to that report only: the EUDR report's custom fields live in `fields.json`, another report's in its entry of `reports.json`. Its key SHALL be unique in the country.

The order of the list SHALL be the order of the template's columns and of the Excel export's columns. In the report and the GeoJSON export, the farm's own data, `region` and `association` keep a fixed place, and the custom fields follow the list's order; the farm details show the configurable fields in the list's order. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the five core fields and six builtin fields are each present exactly once, and no field has a `visibleInTable` property

#### Scenario: The production fields are builtin

- **WHEN** `GET /fields?country=CO` answers
- **THEN** `productionDate`, `productionDateEnd`, `production` and `cropType` have `kind: "builtin"`, and `documents` has `kind: "core"`, `enabled: true`, `required: false` and `inReport: true`

#### Scenario: Stored flags can't relax the EUDR minimum

- **WHEN** CO's `fields.json` has `{"id": "cropType", "enabled": false}` and `{"id": "production", "required": false, "in_report": false}`
- **THEN** `GET /fields?country=CO` returns `cropType` and `production` enabled, required and in the report, the file is not reported as invalid, and its stored entries are unchanged

#### Scenario: Another report relaxes them

- **WHEN** CO's `organico` lists `{"id": "cropType", "enabled": true, "required": false}` and doesn't list `production`
- **THEN** `organico`'s `cropType` is enabled and optional, and its `production` is disabled

#### Scenario: A custom field belongs to one report

- **WHEN** CO's `fields.json` has the custom field `lote` and CO's `organico` has the custom field `cert_org`
- **THEN** `GET /fields?country=CO` lists `lote` and not `cert_org`, and `organico`'s fields list `cert_org` and not `lote`

### Requirement: Per-country fields file

In the per-country layout, each country folder MAY contain `fields.json`, a JSON list, read only through the storage module and under the same lock as `index.json`. It holds the EUDR report's fields.

An entry with a `deleted` key SHALL be the tombstone of a deleted custom field: its `deleted` SHALL be `true` and its `id` SHALL follow the custom key rules below; a core or builtin id SHALL NOT be a tombstone. A tombstone SHALL NOT be a field of the country: it reserves its key (see the `admin-deletion` capability).

An entry whose `id` is a core id SHALL only set that field's position: any other key SHALL be ignored, `enabled`, `required`, `in_report` and `label` included. An entry whose `id` is a builtin id MAY set:

- `enabled`, `required` and `in_report` as booleans; a missing one takes the builtin's default (`enabled: true` and `in_report: true` for every builtin; `required: true` for `productionDate`, `production` and `cropType`, and `required: false` for `productionDateEnd`, `region` and `association`);
- `label`, with `es` and `en` of 1 to 60 characters, only for `region` and `association`;
- `removed`, a boolean defaulting to `false`. A builtin with `removed: true` SHALL be out of the EUDR report: it SHALL be served with `enabled`, `required` and `in_report` all `false`, whatever its other flags. The API SHALL write it as `{"id": <id>, "enabled": false, "removed": true}`, so a reader that ignores `removed` reads it as disabled. On `productionDate`, `production` and `cropType`, `removed` SHALL be ignored like any stored flag that relaxes the EUDR minimum.

Any other entry SHALL be a custom field with:

- `id` (its key) matching `^[a-z][a-z0-9_]{0,9}$` and not one of `id`, `area`, `country`, `croptype`, `documents`, `producer`, `production`, `region`;
- `type`: `text`, `number`, `date` or `link`;
- `label`, with `es` and `en` of 1 to 60 characters;
- an optional `example`, with `es` and `en` of 1 to 100 characters;
- optional boolean flags defaulting to `enabled: true`, `required: false` and `in_report: true`.

Values SHALL be validated strictly: a string, a number or null SHALL NOT count as a boolean. Unknown keys SHALL be ignored. Core and builtin fields missing from the file SHALL be appended after the listed ones, in default order, with their default flags, and SHALL NOT count as a problem.

#### Scenario: Reordering and a custom field

- **WHEN** CO's `fields.json` lists `region` first, then a custom `lote` of type `text`, then the remaining fields
- **THEN** `GET /fields?country=CO` returns `region` first, then `lote` with `kind: "custom"`, `type: "text"` and its labels, then the remaining fields in file order

#### Scenario: Partial file

- **WHEN** CO's `fields.json` only lists `{"id": "association", "required": true}` and `{"id": "cropType"}`
- **THEN** the response starts with `association` (required) and `cropType` (enabled, required and in the report), and continues with the other core and builtin fields in default order with default flags

#### Scenario: Core fields can't be changed

- **WHEN** CO's `fields.json` contains `{"id": "producer", "enabled": false, "required": false, "in_report": false, "label": {"es": "Socio", "en": "Member"}}`
- **THEN** `producer` is returned enabled, required, in the report and with its default labels, at the position of that entry

#### Scenario: Stored flags of documents are ignored

- **WHEN** CO's `fields.json` contains `{"id": "documents", "enabled": false, "required": true, "in_report": false}`
- **THEN** the file is valid, and `documents` is returned enabled, not required and in the report, at the position of that entry

#### Scenario: A production field turned off

- **WHEN** CO's `fields.json` contains `{"id": "production", "enabled": false}` and `{"id": "cropType", "required": false, "in_report": false}`
- **THEN** `production` is returned with `enabled: false`, `required: false` and `inReport: false`, and `cropType` enabled, not required and out of the report

#### Scenario: A label on a production field

- **WHEN** CO's `fields.json` contains `{"id": "cropType", "label": {"es": "Cultivo", "en": "Crop"}}`
- **THEN** the file is invalid and an error names the entry

#### Scenario: A tombstone is not a field

- **WHEN** CO's `fields.json` lists `region`, `{"id": "certificac", "deleted": true}` and a custom `lote`
- **THEN** `GET /fields?country=CO` returns `region`, then `lote`, and no `certificac`

#### Scenario: A builtin can't be a tombstone

- **WHEN** CO's `fields.json` contains `{"id": "region", "deleted": true}`
- **THEN** the file is invalid and an error names the entry

#### Scenario: A builtin out of the EUDR report

- **WHEN** CO's `fields.json` contains `{"id": "region", "removed": true}`
- **THEN** `GET /fields?country=CO` returns `region` with `enabled: false`, `required: false` and `inReport: false`, and `GET /admin/reports/eudr/fields` lists it in `availableBuiltins`, not in `fields`

#### Scenario: A reader that ignores removed

- **WHEN** the API took `association` out of CO's EUDR report and the file is read by a release that doesn't know `removed`
- **THEN** that release returns `association` disabled

#### Scenario: The EUDR minimum can't be removed by hand

- **WHEN** CO's `fields.json` contains `{"id": "cropType", "removed": true}`
- **THEN** `GET /fields?country=CO` returns `cropType` enabled, required and in the report, and the file is not reported as invalid

#### Scenario: A non-boolean removed

- **WHEN** CO's `fields.json` contains `{"id": "region", "removed": "yes"}`
- **THEN** the file is invalid and an error names the entry

### Requirement: All-or-nothing validation

The fields file SHALL be invalid when any of these holds:

- it is not valid JSON or not a list;
- an entry breaks a rule of the per-country fields file;
- a builtin entry other than `region` and `association` has a `label`;
- an `id` appears more than once, a tombstone's included;
- it holds more than 10 custom entries, disabled ones included and tombstones not.

An invalid file SHALL make the country use the whole default configuration. For every problem, the storage module SHALL log an error naming the file and the reason, and SHALL keep the list of problems readable for the admin, without the storage path. An I/O error while reading SHALL make that read use the default configuration. It SHALL NOT be cached, and the next read SHALL retry. A missing file SHALL mean the default configuration, with no problem.

#### Scenario: One invalid entry

- **WHEN** CO's `fields.json` disables `region` and contains a custom field with `type: "list"`
- **THEN** `GET /fields?country=CO` returns the default configuration, with `region` enabled, and an error names the entry and its type

#### Scenario: Too many custom fields

- **WHEN** CO's `fields.json` contains 11 valid custom fields, 3 of them disabled
- **THEN** the default configuration is returned and an error says the limit is 10

#### Scenario: Tombstones don't count

- **WHEN** CO's `fields.json` contains 10 valid custom fields and 2 tombstones
- **THEN** `GET /fields?country=CO` returns CO's configuration with its 10 custom fields

#### Scenario: A tombstone and a field with the same key

- **WHEN** CO's `fields.json` contains `{"id": "lote", "deleted": true}` and a custom field `lote`
- **THEN** the default configuration is returned and an error says the id is repeated

#### Scenario: Not JSON

- **WHEN** CO's `fields.json` is not valid JSON
- **THEN** `GET /fields?country=CO` answers 200 with the default configuration

#### Scenario: Transient read error

- **WHEN** reading CO's `fields.json` raises an I/O error once and then succeeds
- **THEN** the first read returns the default configuration, and the next read returns the file's configuration

### Requirement: Effective flags of a disabled field

A disabled builtin or custom field SHALL keep its stored flags in the file, but its effective `required` and `in_report` SHALL be false.

#### Scenario: Disabled required field

- **WHEN** CO's `fields.json` has `region` with `enabled: false` and `required: true`
- **THEN** `GET /fields?country=CO` returns `region` with `enabled: false`, `required: false` and `inReport: false`

### Requirement: Default configuration

The API SHALL define a default configuration equal to the upload template as it was before per-country fields:

- **order:** `id`, `producer`, `productionDate`, `productionDateEnd`, `production`, `region`, `coordinates`, `area`, `cropType`, `association`, `documents`;
- **required:** `producer`, `coordinates`, `productionDate`, `production` and `cropType`;
- every field enabled and in the report;
- **labels:** the labels of `id`, `producer`, `productionDate`, `productionDateEnd`, `region`, `area`, `cropType` and `association` are the template's Spanish and English row-2 headers.

The default SHALL be used when the country has no `fields.json`, when its file is invalid or can't be read, in the flat layout, and for a country that is not registered or is disabled.

#### Scenario: No file

- **WHEN** CO is enabled and has no `fields.json`
- **THEN** `GET /fields?country=CO` returns the default configuration

#### Scenario: Flat layout

- **WHEN** the layers root uses the flat layout
- **THEN** `GET /fields?country=CO` returns the default configuration

#### Scenario: Unknown or disabled country

- **WHEN** `GET /fields?country=ZZ` is called and ZZ is not registered, or is registered but disabled with a valid `fields.json`
- **THEN** the default configuration is returned

#### Scenario: Default matches the web's template constants

- **WHEN** the default configuration is serialized as `GET /fields` returns it
- **THEN** it equals `apps/web/src/test/fixtures/defaultUploadFields.json`

### Requirement: Public fields route

`GET /fields?country=CC` SHALL return a country's full effective field list in order, core, builtin and custom alike, disabled ones included. That list SHALL be the fields of the country's EUDR report (see `report-types`, "Built-in EUDR report"), the same list `GET /reports` returns for that report. The route SHALL be kept so that a tab opened before report types keeps working. Each field SHALL carry:

- `id` and `kind`;
- `label`, with `es` and `en`: the stored label, or the default one when none is stored or the field is core;
- `enabled`, `required` and `inReport`.

A custom field SHALL also carry `type` and `example` (`null` when it has none). The response SHALL be a list discriminated by `kind`, and every field the response always sends SHALL be required in the OpenAPI schema. A malformed country code SHALL answer 422. The route SHALL NOT answer 500 because of a country's fields file.

#### Scenario: Malformed country

- **WHEN** `GET /fields?country=co` is called
- **THEN** the API answers 422

#### Scenario: Contract

- **WHEN** the OpenAPI document is generated
- **THEN** `/fields` declares a response of a list of `CoreUploadField | BuiltinUploadField | CustomUploadField` discriminated by `kind`, with every property required

#### Scenario: The EUDR report's fields

- **WHEN** CO has a `reports.json` with the report `organico` and a client calls `GET /fields?country=CO`
- **THEN** the response equals the `fields` of the report with id `eudr` in `GET /reports?country=CO`, and none of `organico`'s flags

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

### Requirement: Default configuration matches the web's template constants

A web test SHALL check the API's default configuration fixture (`src/test/fixtures/defaultUploadFields.json`) against the template constants in `src/utils/excel.ts`:

- the core and builtin fields, expanded to their template columns in order, SHALL equal `TEMPLATE_COLUMNS`;
- the expanded required fields SHALL equal `EXCEL_MANDATORY_HEADERS`;
- each single-column field's labels SHALL map back to its own column through the template's header matching.

#### Scenario: Template constants drift

- **WHEN** a column is added to `TEMPLATE_COLUMNS` or a mandatory header changes without the API's default changing
- **THEN** the web parity test fails

### Requirement: List a country's fields for administration

`GET /admin/reports/{report}/fields` SHALL return, for the report `{report}` of the country of the admin's session only:
- `fields`: the fields in the report, in its order, published or not, enabled or not; a builtin field out of the report SHALL NOT be in it;
- `availableBuiltins`: the builtin fields out of the report, in default order, as `GET /reports` serves them;
- `isDefault`, `readable` and `errors`: for `eudr`, whether the country has no `fields.json` or it is invalid or unreadable (`isDefault`), whether it can be read and parsed as a JSON list (`readable`) and its problems without the storage path (`errors`); for any other report, `isDefault: false`, `readable: true` and no errors;
- `customFieldsMax` (10, per report).

The request SHALL NOT accept a country. A report the country doesn't have, has deleted or whose entry was rejected SHALL answer 404.

#### Scenario: No file

- **WHEN** CO has no `fields.json` and a CO admin calls `GET /admin/reports/eudr/fields`
- **THEN** the response is 200 with the default configuration in `fields`, no `availableBuiltins`, `isDefault: true`, `readable: true` and no errors

#### Scenario: Invalid file reported

- **WHEN** CO's `fields.json` has a custom field with `type: "list"`
- **THEN** the response for `eudr` has the default configuration, `isDefault: true`, `readable: true`, and an error that names the entry and its type

#### Scenario: A new report's fields

- **WHEN** CO has the unpublished report `organico` with only the core fields and a CO admin calls `GET /admin/reports/organico/fields`
- **THEN** `fields` lists exactly the five core fields and `availableBuiltins` lists `productionDate`, `productionDateEnd`, `production`, `region`, `cropType` and `association`

#### Scenario: Another report's fields

- **WHEN** CO's `fields.json` has the custom field `lote` and a CO admin calls `GET /admin/reports/organico/fields`
- **THEN** neither `fields` nor `availableBuiltins` has `lote`

#### Scenario: The old route is gone

- **WHEN** a CO admin calls `GET /admin/fields`
- **THEN** the API answers 404

### Requirement: Create a custom field

`POST /admin/reports/{report}/fields` SHALL create a custom field in the report `{report}` of the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`): in `fields.json` for `eudr`, in the report's entry of `reports.json` for any other report. The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already a key of any report of the country (EUDR included), by an enabled, disabled or deleted field, equals, as the reader compares headers, the Spanish or English label of another field of the report, or equals, compared the same way, a name the geo file import reads or a property the GeoJSON export writes on its own (see "Rules shared by the field admin routes"). The new field SHALL be enabled, not required and in the report, and SHALL be added at the end of the report's list. It SHALL be in no other report. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the report already has 10 custom fields (disabled ones included, deleted ones not); another report's custom fields SHALL NOT count.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"` to `/admin/reports/eudr/fields`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Key taken by a deleted field

- **WHEN** CO deleted the custom field `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field gets `id: "certific_2"` and the tombstone of `certificac` is unchanged

#### Scenario: Key taken in another report

- **WHEN** CO's EUDR report has the custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote" in `organico`
- **THEN** the new field gets `id: "lote_2"`

#### Scenario: Key equal to another field's label

- **WHEN** CO has a custom field `variedad` labelled "Variedades" and a CO admin creates a field labelled "Variedades de café" in the same report
- **THEN** the new field gets `id: "variedad_2"`, not `variedades`

#### Scenario: Key equal to a geo file name

- **WHEN** a CO admin creates a field labelled "Cultivo." (Shapefile name `CULTIVO`), "Área (ha)" (`AREA_HA`) or "Status:" (the export's `status`)
- **THEN** the new field gets `id: "cultivo_2"`, `"area_ha_2"` or `"status_2"`

#### Scenario: Key equal to the results comment

- **WHEN** a CO admin creates a field labelled "Justificaciones" and a farm's justification is exported to Excel or GeoJSON in Spanish and uploaded again
- **THEN** the new field gets `id: "justificac"`, and the upload gives back the field's value, not the justification

#### Scenario: Eleventh custom field

- **WHEN** CO's EUDR report has 10 custom fields, 2 of them disabled, and a CO admin posts a new one to `eudr`
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

#### Scenario: The cap counts one report

- **WHEN** CO's EUDR report has 10 custom fields and a CO admin posts a new one to `organico`
- **THEN** the response is 201

#### Scenario: A deletion frees a place

- **WHEN** CO's EUDR report has 10 custom fields, deletes one, and a CO admin posts a new one
- **THEN** the response is 201

#### Scenario: Created from another report

- **WHEN** a CO admin posts the label «N° de lote» / "Lot number" and `type: "text"` to `/admin/reports/organico/fields`
- **THEN** `organico` lists `n_de_lote` enabled, last and optional, its entry holds the definition, CO's `fields.json` is byte for byte unchanged, and `GET /fields?country=CO` doesn't list it

### Requirement: Edit a field

`PUT /admin/reports/{report}/fields/{key}` SHALL update a builtin or custom field of the report `{report}`: its `required` and `inReport`, and its `label` and `example` where the field has them, in that report only, as a partial update: a property the body omits SHALL keep its stored value, so `required`, `inReport`, `label` and `example` are all optional, and an explicit `null` for `required` or `inReport` SHALL be rejected with 422. A custom field SHALL have a label (`label: null` is 400) and MAY have an example (`example: null` removes it); `region` and `association` MAY have a label (`label: null` restores the default label, and SHALL be rejected with 400 naming the other field when another field of the report already uses that default label in either language); `productionDate`, `productionDateEnd`, `production` and `cropType` SHALL have neither (a `label` or an `example` is 400). A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` (the «Activo» switch) SHALL change only through `PATCH /admin/reports/{report}/fields/{key}` with `{"enabled": <bool>}`. That route SHALL refuse to enable `productionDateEnd` while `productionDate` is disabled (see "The production end date depends on the production date"). Neither route SHALL add a field to the report ("Add a builtin field to a report" does). Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field in the report `{report}` (a builtin out of the report, a deleted key, another report's field) or a report the country doesn't have. In the EUDR report, `productionDate`, `production` and `cropType` SHALL stay enabled, required and in the report: `PATCH` with `enabled: false`, and `PUT` with `required: false` or `inReport: false`, on one of them in `eudr` SHALL be rejected with 400 saying it is part of the EUDR minimum, and nothing SHALL be written. The same changes SHALL be accepted in any other report.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` in its EUDR report, and a CO admin puts its labels with `required: true` in `eudr`
- **THEN** `GET /fields?country=CO` returns `certificac` required, and `GET /fields?country=EC` is unchanged

#### Scenario: Edit a disabled field's label

- **WHEN** CO's `lote` is disabled with stored `required: true` and a CO admin puts only a new `label`
- **THEN** the file keeps `required: true` and `in_report` as stored, and enabling `lote` again returns it required

#### Scenario: Flag on region stores no label

- **WHEN** a CO admin puts `region` with only `required: true` and the file had no `label` for it
- **THEN** the entry stored for `region` has `required: true` and no `label`

#### Scenario: Restoring a default label another field uses

- **WHEN** CO's `fields.json`, written on the share by hand, renames `region` to "Departamento" and has a custom field labelled "Región", and an admin puts `region` with `label: null`
- **THEN** the response is 400 naming that field and the file is unchanged

#### Scenario: Disable association

- **WHEN** a CO admin patches `association` with `enabled: false`
- **THEN** `GET /fields?country=CO` returns `association` with `enabled: false`, `required: false` and `inReport: false`

#### Scenario: Make the crop type optional and keep it out of the report

- **WHEN** CO's `organico` has `cropType` enabled and a CO admin puts `cropType` in `organico` with `required: false` and then with `inReport: false`
- **THEN** `GET /admin/reports/organico/fields` returns `cropType` enabled, not required and out of the PDF, and neither `fields.json` nor the stored entry gets a `label`

#### Scenario: Disable the production

- **WHEN** `organico` has `production` and a CO admin patches `production` in `organico` with `enabled: false`
- **THEN** `organico`'s `production` has `enabled: false`, `required: false` and `inReport: false`, and `GET /fields?country=CO` still returns `production` enabled and required

#### Scenario: A label on a production field

- **WHEN** a CO admin puts `cropType` with a `label`
- **THEN** the response is 400 and the file is unchanged

#### Scenario: Core field locked

- **WHEN** a CO admin puts `producer`, `coordinates` or `documents`, or patches one of them with `enabled: false`
- **THEN** the response is 400 saying that a core field can only change its position, and the file is unchanged

#### Scenario: Type change refused

- **WHEN** CO's custom field `lote` has `type: "text"` and a CO admin puts it with `type: "number"`
- **THEN** the response is 400 and `lote` keeps `type: "text"`

#### Scenario: Another country's field

- **WHEN** EC has a custom field `lote`, CO has none, and a CO admin puts or patches `lote`
- **THEN** the response is 404 and neither country's file changes

#### Scenario: The EUDR minimum can't be relaxed

- **WHEN** a CO admin patches `cropType` in `eudr` with `enabled: false`, or puts `production` in `eudr` with `required: false`, or `productionDate` in `eudr` with `inReport: false`
- **THEN** each response is 400 saying the field is part of the EUDR minimum, and `fields.json` is unchanged

#### Scenario: A label edited from another report

- **WHEN** `organico` has `region` and a CO admin puts `region` in `organico` with the label «Departamento» / "Department"
- **THEN** `organico`'s item for `region` holds that label, and `fields.json` and every other report keep their own

#### Scenario: Adding a field to a report

- **WHEN** `organico` doesn't list `region` and a CO admin patches `region` in `organico` with `enabled: true`, or puts it with `required: true`
- **THEN** the response is 404 and `organico`'s entry is unchanged

### Requirement: Reorder a country's fields

`PUT /admin/reports/{report}/fields` SHALL take `order`, the ids of every field in the report `{report}` of the session's country, core, builtin and custom, enabled or not, each exactly once, and SHALL store that report's fields in that order, without changing the order of any other report. A builtin field out of the report and a deleted key are not fields of the report: they SHALL NOT be part of `order`. For `eudr` the order SHALL be stored in `fields.json`, followed by the builtin entries out of the report and then the tombstones, each as stored. For any other report it SHALL be stored in its `reports.json` entry, followed by its tombstones; a core field the entry didn't list SHALL be written as `{"id": <id>}`. An `order` that misses a field, names an unknown, out-of-report or deleted one or repeats one SHALL be rejected with 400 naming the ids involved. The response SHALL be the same body as `GET /admin/reports/{report}/fields`.

#### Scenario: Move a core field

- **WHEN** a CO admin puts an order of `eudr` with `cropType` right after `producer`
- **THEN** `GET /fields?country=CO` returns `cropType` right after `producer` and every other field in the order sent, and `organico`'s order is unchanged

#### Scenario: Stale order

- **WHEN** CO's EUDR report gained a custom field after the admin's page loaded and the admin puts an order without it
- **THEN** the response is 400 naming the missing field, and the order is unchanged

#### Scenario: Reorder after a deletion

- **WHEN** CO deleted `certificac` and a CO admin puts an order of every remaining field of `eudr`
- **THEN** the response is 200, and CO's `fields.json` keeps `{"id": "certificac", "deleted": true}`

#### Scenario: Order naming a deleted field

- **WHEN** CO deleted `certificac` (in another tab) and a CO admin puts an order that still includes it
- **THEN** the response is 400 naming `certificac` as unknown, and the order is unchanged

#### Scenario: Each report keeps its own order

- **WHEN** `organico` has `region` and a CO admin puts an order of `organico` with `region` first
- **THEN** `organico`'s fields start with `region`, and `GET /fields?country=CO` keeps its order

#### Scenario: Only the fields in the report

- **WHEN** `organico` has only the core fields and a CO admin puts an order of those five
- **THEN** the response is 200 and `organico`'s entry lists exactly those five ids; an order that also names `cropType` is 400 naming it as unknown

#### Scenario: A builtin out of the EUDR report keeps its entry

- **WHEN** CO took `region` out of its EUDR report and a CO admin reorders `eudr`
- **THEN** `fields.json` still has `{"id": "region", "enabled": false, "removed": true}`, after the fields in the report

### Requirement: Rules shared by the field admin routes

Labels SHALL have `es` and `en` of 1 to 60 characters after trimming, and examples 1 to 100. A body that breaks a shape rule (an empty or too long label, an unknown type, an unknown property) SHALL be rejected with 422 and nothing SHALL be written. Labels SHALL be compared as the Excel reader compares headers: ignoring case, surrounding spaces and repeated inner spaces. A label SHALL NOT equal the Spanish or English label of another field of the same report: that SHALL be rejected with 400 naming the other field. A label MAY equal the label of a field of another report, since each report has its own template. A label SHALL NOT equal the key of another custom field of the same report, since the reader also recognizes a custom field by its key: that SHALL be rejected with 400 naming that field. A label SHALL NOT contain a line break, since the reader reads each line of a header as a name of its own: that SHALL be rejected with 400. A label SHALL NOT equal a fixed Spanish or English header the Excel reader always recognizes (the headers of the template's 19 columns before per-country fields, and the old template's "País" / "Country") unless it is a header of the field's own column: that SHALL be rejected with 400 naming the field that header belongs to. A test SHALL check that the API's list of fixed headers equals the web reader's. A label SHALL NOT equal a name the geo file import reads for a fixed column (its GeoJSON name, its Shapefile name or an alias, such as `productionDate`, `CANTIDAD` or `ProducerName`), since a fixed name always wins there over a custom field, unless it is a name of the field's own column: that SHALL be rejected with 400 naming the field that name belongs to. A label SHALL NOT equal a property the GeoJSON export writes on its own (the validation `status`, `ProductionPlace`) nor the justification header of the exports («Justificación», «Justification») nor the three columns the validation Excel export adds after the template's («Resultado Validación», «Tipo de Inconsistencia», «Porcentaje de Traslape» and their English names, each compared as one name), since the export writes it over a custom field of the same name and an upload of the export would read it as that field: that SHALL be rejected with 400 naming the property. These rules SHALL apply only to the admin routes: a saved `fields.json` or `reports.json` SHALL NOT be revalidated against them, and an edit whose label, in both languages and as the reader compares, equals the field's stored label SHALL NOT validate it again, so a saved field that now conflicts can still have its other properties edited; a label that differs in either language SHALL be validated in full. A test SHALL check that the API's lists equal the geo file import's names, the export's own properties, the justification header and the validation export's headers in both languages, and a web test SHALL check the fixture against the headers the validation export writes.

Every write SHALL go through the storage module under its lock, and SHALL write one file (`report-types`, "Writes of a report's fields"). It SHALL keep every other entry of that file exactly as stored, unknown properties included. When the country has no `fields.json`, the first write of the EUDR report SHALL store every core and builtin field explicitly in the default order. When `fields.json` can't be read, isn't a JSON list or is invalid, a write of the EUDR report SHALL be rejected with 409 saying it must be fixed on the share, and the file SHALL NOT be changed. The storage module SHALL NOT write a file that its own validation would reject. After a write, `GET /fields` and `GET /reports` SHALL return the new configuration on the next call.

#### Scenario: Unknown properties survive an edit

- **WHEN** CO's `fields.json` has `{"id": "region", "enabled": true, "hint": "x"}` and a CO admin disables `association` in `eudr`
- **THEN** the stored `region` entry still has `"hint": "x"`

#### Scenario: Invalid file not overwritten

- **WHEN** CO's `fields.json` has a repeated id and a CO admin creates a field in `eudr`
- **THEN** the response is 409, the file is byte-for-byte unchanged, and `GET /fields?country=CO` still returns the default configuration

#### Scenario: Repeated label

- **WHEN** a CO admin creates a field labelled "Región" in `eudr`
- **THEN** the response is 400 naming `region`, and nothing is written

#### Scenario: The same label in another report

- **WHEN** CO's EUDR report has the custom field `lote` labelled «Lote» and a CO admin creates a field labelled «Lote» in `organico`
- **THEN** the response is 201

#### Scenario: A label that is another field's fixed header

- **WHEN** CO renamed `association` to "Cooperativa" and a CO admin creates a field labelled "Asociación", or labelled "  país "
- **THEN** the response is 400 naming `association` (or `country`), and nothing is written

#### Scenario: A builtin keeps its own fixed header

- **WHEN** a CO admin puts `region` with `label: {"es": "Región", "en": "Region"}`
- **THEN** the label is saved

#### Scenario: A label that is a geo file name

- **WHEN** a CO admin creates a field labelled "CANTIDAD", or relabels a custom field "producerName" in English
- **THEN** the response is 400 naming `production` (or `producer`), and nothing is written

#### Scenario: A label that is an export property

- **WHEN** a CO admin creates a field labelled "Status", or labelled "Justification" in English
- **THEN** the response is 400 naming the property `status` (or `Justification`), and nothing is written

#### Scenario: A builtin keeps its own geo file name

- **WHEN** a CO admin puts `association` with `label: {"es": "ASOCIACION", "en": "Cooperative"}`
- **THEN** the label is saved

#### Scenario: A saved conflicting field stays valid

- **WHEN** CO's `fields.json` has a custom field `cultivo` labelled "Cultivo", and a CO admin makes it required
- **THEN** `GET /fields?country=CO` still returns CO's configuration with `cultivo`, and the flag is saved

#### Scenario: A saved conflicting field's example is edited

- **WHEN** CO's `fields.json` has a custom field `cultivo` labelled "Cultivo" / "Crop", and a CO admin puts the same label with a new `example`
- **THEN** the response is 200 and the example is saved; with the label "Cultivo" / "Crop variety" the response is 400 naming `cropType`

#### Scenario: A label that is a validation export header

- **WHEN** a CO admin creates a field labelled "Validation Result", or relabels a custom field "Tipo de Inconsistencia"
- **THEN** the response is 400 naming the header, and nothing is written

#### Scenario: Inner spaces

- **WHEN** CO's EUDR report has a custom field labelled "Lote A" and a CO admin creates a field labelled "Lote  A" in `eudr`
- **THEN** the response is 400 naming the first field

#### Scenario: A label that is another field's key

- **WHEN** CO's EUDR report has the custom field `lote` relabelled "Parcela", and a CO admin creates a field labelled "Lote" in `eudr`
- **THEN** the response is 400 naming `lote`, and nothing is written

#### Scenario: A field keeps its own key as a label

- **WHEN** a CO admin puts the custom field `lote` with the label "lote"
- **THEN** the label is saved

#### Scenario: A label with a line break

- **WHEN** a CO admin creates a field labelled "Lote\nA"
- **THEN** the response is 400, and nothing is written

### Requirement: Fields administration UI

The admin SHALL provide a report editor at `/[locale]/admin/reports/{id}`, opened from the report types page (`report-types`, "Report types administration UI"), that lists the fields in the report `{id}` of the session's country, the `fields` of `GET /admin/reports/{id}/fields`, in order, one per row. A builtin field out of the report SHALL NOT have a row. Its title SHALL be the report's name in the admin's language, from `GET /admin/reports`, and it SHALL offer a way back to «Informes» / «Reports». An id the country doesn't have SHALL show that the report doesn't exist, with the way back. The page SHALL say, under its title, «Elige qué columnas pide este informe, en qué orden, cuáles son obligatorias y cuáles salen en el PDF. Cada informe tiene sus propios campos.» / «Choose which columns this report asks for, in which order, which are required and which are printed in the PDF. Each report has its own fields.». The same design SHALL apply to every report, the built-in one included.

Each row SHALL show the field's label in the admin's language, what it is, as a chip: «Fijo» / «Fixed» (with a lock) for a core field, «Sugerido» / «Suggested» for a built-in one, «Propio» / «Custom» for one created for the report, and a custom field's type and key, and controls to move it up or down, to activate it in this report («Activo» / «Active»), to make it required («Obligatorio» / «Required») and to print it in the PDF («Sale en el PDF» / «In the PDF»). The «Activo» control SHALL send `PATCH /admin/reports/{id}/fields/{key}`. The required and PDF controls SHALL send `PUT /admin/reports/{id}/fields/{key}` with only their own flag, and the edit form SHALL send only the labels and example (only the label for `region` and `association`), never the flags or an unchanged default label. No row SHALL show a chip saying the field is not in the report.

Under the page's note about open tabs, a legend titled «Tipos de campo» / «Field kinds» SHALL list the three kinds and what each allows: «Fijo: siempre está en el informe; sólo puedes cambiar su posición.», «Sugerido: viene con Monbo; puedes agregarlo a este informe o quitarlo, activarlo, hacerlo obligatorio y mostrarlo en el PDF. Sólo Región y Asociación pueden cambiar de nombre.» and «Propio: lo creaste para este informe; puedes editarlo, desactivarlo o eliminarlo.» («Fixed: it's always in the report; you can only change its position.», «Suggested: it comes with Monbo; you can add it to this report or remove it, activate it, make it required and print it in the PDF. Only Region and Cooperative can be renamed.», «Custom: you created it for this report; you can edit, deactivate or delete it.»).

Moving a field SHALL send `PUT /admin/reports/{id}/fields` with the whole order of the listed fields and SHALL show the list the API returns. The first field SHALL NOT offer to move up and the last SHALL NOT offer to move down.

A core field SHALL show as locked. Instead of the three switches, its row SHALL say its fixed state as text: «Siempre activo» / «Always enabled», then «Obligatorio» / «Required» or «Opcional» / «Optional», then «Sale en el PDF» / «In the PDF», whether or not the fields file can be written. Its pencil SHALL be off-limits. A field whose «Activo» is off SHALL have its required and PDF controls off-limits. In the built-in report (`builtin: true`), the rows of `productionDate`, `production` and `cropType` SHALL have their three switches on and off-limits, with the reason «El informe EUDR siempre pide este dato.» / «The EUDR report always asks for this data.». A row SHALL NOT show the reason of an off-limits control as visible text. Instead, each off-limits switch and pencil SHALL say its reason in its tooltip, and the reason SHALL be its accessible description, while its accessible name stays the same: a core field's pencil says that the field is fixed and only its position can change, a field whose «Activo» is off has its required and PDF switches say «Activa el campo para cambiar esto.» / «Activate the field to change this.», the pencil of `productionDate`, `productionDateEnd`, `production` and `cropType` says that its name is fixed and it can't be edited, the «Activo» switch of `productionDateEnd`, while `productionDate` is off, says «Activa primero la fecha de producción.» / «Activate the production date first.», and in the built-in report the three switches of `productionDate`, `production` and `cropType` say the EUDR reason above. A control that is off-limits only while a write is pending SHALL carry no reason. The page's alert SHALL keep saying, once, why nothing can be changed when the fields file can't be written.

The page's main action SHALL be «Agregar campo» / «Add field», which SHALL open a menu with, under «Campos sugeridos» / «Suggested fields», each field of `availableBuiltins` by its label in the admin's language, or «Este informe ya tiene todos los campos sugeridos.» / «This report already has every suggested field.» when there is none, and then «Crear campo nuevo» / «Create a new field». Choosing a suggested field SHALL send `POST /admin/reports/{id}/fields/builtin` with its id, SHALL show the list the API returns and SHALL say «Agregaste {{name}} a este informe.» / «You added {{name}} to this report.». `productionDateEnd` SHALL be off-limits in the menu while `productionDate` is not in the report or its «Activo» is off, with the visible reason «Agrega y activa primero la fecha de producción.» / «Add and activate the production date first.». «Crear campo nuevo» SHALL open the field form; when the report already has 10 custom fields, it SHALL be off-limits with the visible reason «Llegaste al límite de 10 campos propios en este informe.» / «You reached the limit of 10 custom fields in this report.», which the page SHALL also show under its header. «Agregar campo» SHALL be off-limits while the fields file can't be written or a write is pending. An add the API refuses with 400 or 404 (another tab changed the report) SHALL show the refusal and reload the list.

The field form SHALL create the field in this report only. It SHALL ask for the Spanish and English labels, the type (text, number, date or link, each explained) and an optional example in Spanish and English. It SHALL NOT ask for the key: it SHALL say that the API makes it from the Spanish label and that it is permanent, as is the type. Editing SHALL be offered by a pencil icon button (see the `admin-deletion` capability). Editing a custom field SHALL offer its labels and example and show its type and key, not editable; editing `region` or `association` SHALL offer only their labels; `productionDate`, `productionDateEnd`, `production`, `cropType` and core fields SHALL NOT offer to be edited.

Each custom and built-in field's row SHALL offer a trash icon button that opens the confirmation modal of the `admin-deletion` capability, except the rows of core fields and, in the built-in report, of `productionDate`, `production` and `cropType`. For a custom field, the modal SHALL be titled «¿Eliminar el campo {{name}}?» / «Delete the field {{name}}?» and say «Se elimina de este informe: su plantilla, la carga, el PDF y los exports dejan de pedirlo y mostrarlo. Su clave {{key}} queda reservada: ningún campo nuevo la vuelve a usar. No se puede deshacer.» / «It is deleted from this report: its template, the upload, the PDF and the exports stop asking for it and showing it. Its key {{key}} stays reserved: no new field reuses it. This can't be undone.», and the done message SHALL be «Eliminaste el campo {{name}}.» / «You deleted the field {{name}}.». For a built-in field, the modal SHALL be titled «¿Quitar {{name}} de este informe?» / «Remove {{name}} from this report?» and say «Este informe deja de pedirlo y mostrarlo. Puedes volver a agregarlo con «Agregar campo».» / «This report stops asking for it and showing it. You can add it again with «Add field».», and the done message SHALL be «Quitaste {{name}} de este informe.» / «You removed {{name}} from this report.». The modal SHALL NOT name other reports. Confirming SHALL send `DELETE /admin/reports/{id}/fields/{key}` and SHALL show the list the API returns. A 404 (the field was deleted in another tab) SHALL reload the list.

When `GET /admin/reports/{id}/fields` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to add, create, edit, move, activate, deactivate or delete fields. The page SHALL say, at all times, that changes apply to whoever opens or reloads Monbo, and that a page already open keeps the previous fields until it is reloaded.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason, except the coded refusals of «Translated field refusals», which are shown with the code's own translated sentence.

#### Scenario: Only the report's fields

- **WHEN** a CO admin opens the editor of a new report `organico`, which has only the core fields
- **THEN** the page lists exactly the five core fields, no row says «No está en este informe», and «Agregar campo» lists «Fecha producción», «Fecha fin producción», «Producción», «Región», «Tipo de cultivo» and «Asociación» under «Campos sugeridos»

#### Scenario: Add a suggested field

- **WHEN** a CO admin chooses «Agregar campo» and then «Región» in the editor of `organico`
- **THEN** `addAdminBuiltinField` receives `organico` and `region`, the page shows the returned list with `region` last, and a message says «Agregaste Región a este informe.»

#### Scenario: The end date waits in the menu

- **WHEN** `organico` doesn't have `productionDate` and a CO admin opens «Agregar campo»
- **THEN** «Fecha fin producción» is off-limits and says «Agrega y activa primero la fecha de producción.»

#### Scenario: Nothing left to add

- **WHEN** the report already has every suggested field and a CO admin opens «Agregar campo»
- **THEN** the menu says «Este informe ya tiene todos los campos sugeridos.» and offers «Crear campo nuevo»

#### Scenario: Create a certification field

- **WHEN** a CO admin opens the editor of the built-in report, chooses «Agregar campo», then «Crear campo nuevo», types "Certificación RFA" / "RFA certification", chooses text and saves
- **THEN** `createAdminField` receives the report's id, the labels and `type: "text"` without a key, and the page lists `certificac` last

#### Scenario: Switch sends only its flag

- **WHEN** a CO admin turns on the PDF switch of `region`
- **THEN** `updateAdminField` receives the report's id, `region` and `{ inReport: true }`, and nothing else

#### Scenario: Core fields locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** producer and coordinates show as locked and say «Siempre activo · Obligatorio · Sale en el PDF», the ID, the area and the documents say «Siempre activo · Opcional · Sale en el PDF», none of them has a switch or a trash, their pencil can't be used and has «Este campo es fijo: sólo puedes cambiar su posición.» as its tooltip and accessible description, the row doesn't show that text, and they offer to move up and down

#### Scenario: Disabled field

- **WHEN** CO's `association` is in the built-in report with «Activo» off
- **THEN** its row has no red chip, its required and PDF switches are off and off-limits with «Activa el campo para cambiar esto.» as their tooltip and accessible description, and the row doesn't show that text

#### Scenario: Move a field

- **WHEN** a CO admin moves `cropType` up
- **THEN** `reorderAdminFields` receives every listed field id with `cropType` one place earlier, and the page shows the returned order

#### Scenario: Invalid file

- **WHEN** `GET /admin/reports/eudr/fields` answers with `errors: ["entry 3 ('lote'): type: ..."]`
- **THEN** the page shows the error and offers no way to add, create, edit, move, activate, deactivate or delete fields

#### Scenario: Cap reached

- **WHEN** the report has 10 custom fields, 2 of them inactive
- **THEN** «Crear campo nuevo» can't be used and says «Llegaste al límite de 10 campos propios en este informe.», and the suggested fields can still be added

#### Scenario: Delete a new field

- **WHEN** a CO admin chooses the trash icon of `certificac` and confirms
- **THEN** the modal said «¿Eliminar el campo Certificación RFA?» and that it is deleted from this report, without naming another report, `deleteAdminField` receives the report's id and `certificac`, the page shows the list the API returns without it, and a message says it was deleted

#### Scenario: Remove a suggested field

- **WHEN** a CO admin chooses the trash icon of `region` in the built-in report and confirms
- **THEN** the modal said «¿Quitar Región de este informe?» and that it can be added again with «Agregar campo», `deleteAdminField` receives `eudr` and `region`, the page shows the returned list without `region`, and a message says «Quitaste Región de este informe.»

#### Scenario: Only new fields can be deleted

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of custom fields, `productionDateEnd`, `region` and `association` have a trash icon, and the rows of core fields, `productionDate`, `production` and `cropType` don't

#### Scenario: Deleting a field used by other reports

- **WHEN** a CO admin chooses the trash icon of a custom field in a report while another report has a custom field of its own with the same label
- **THEN** the modal names no other report, and `deleteAdminField` receives only this report's id and the field's key

#### Scenario: Deleted in another tab

- **WHEN** `deleteAdminField` answers 404
- **THEN** the page shows the refusal and reloads the list

#### Scenario: Added in another tab

- **WHEN** `addAdminBuiltinField` answers 400 because the field is already in the report
- **THEN** the page shows the refusal and reloads the list

#### Scenario: Documents can't be edited

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the pencil of `documents` is off, its tooltip and accessible description say «Este campo es fijo: sólo puedes cambiar su posición.», its name is still «Editar Documentos», and the row doesn't show that text

#### Scenario: The production fields can't be renamed

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of crop type, production, production date and production end date have the three switches, their pencil is off, its tooltip and accessible description say «Su nombre es fijo: no se puede editar.», its name is still «Editar Tipo de cultivo» for the crop type, and the row doesn't show that text

#### Scenario: The end date waits for the start date

- **WHEN** CO's report `organico` has `productionDate` with «Activo» off and `productionDateEnd`, and a CO admin opens its editor
- **THEN** the «Activo» switch of `productionDateEnd` is off-limits with «Activa primero la fecha de producción.» as its tooltip and accessible description

#### Scenario: Turning the crop type off

- **WHEN** a CO admin turns off the «Activo» switch of `cropType` in the editor of `organico`
- **THEN** `setAdminFieldEnabled` receives `organico`, `cropType` and `false`, and the row stays in the list with its required and PDF switches off-limits

#### Scenario: Built-in chip

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of `region`, `association`, `productionDate`, `productionDateEnd`, `production` and `cropType` show the chip «Sugerido», producer, coordinates and documents show «Fijo» with a lock, `certificac` shows «Propio», and no row shows «Núcleo», «Predefinido», «Nuevo» or «Incluido»

#### Scenario: Legend

- **WHEN** a CO admin opens the editor of the built-in report in English
- **THEN** under the note about open tabs, a list «Field kinds» explains «Fixed», «Suggested» and «Custom» in one line each, and the Custom line says it was created for this report

#### Scenario: The EUDR minimum is locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the three switches of `productionDate`, `production` and `cropType` are on and off-limits, with «El informe EUDR siempre pide este dato.» as their tooltip and accessible description, their rows have no trash, and those of `productionDateEnd`, `region` and `association` can be used

#### Scenario: The same field in another report

- **WHEN** a CO admin opens the editor of `organico`, which has `productionDate`, `production` and `cropType`
- **THEN** their switches can be used and their rows have a trash

#### Scenario: Unknown report

- **WHEN** a CO admin opens `/es/admin/reports/sello`, a report CO doesn't have
- **THEN** the page says that the report doesn't exist and offers the way back to «Informes»

### Requirement: Custom values travel in attributes

`InputFarmData` SHALL accept an optional `attributes` object that maps a custom field's `key` to a string, a number or null. Any other value (a boolean, a list, an object) SHALL be rejected by the contract.

Every `FarmData` SHALL carry `attributes`, required in the OpenAPI, with only the farm's non-empty values of its country's enabled custom fields, in the order of the country's fields:

- a `number` field SHALL be a float;
- a `date` field SHALL be a `yyyy-mm-dd` string;
- a `text` or `link` field SHALL be the string without surrounding whitespace.

A missing key, a null value and a blank string SHALL be empty. With no custom value, `attributes` SHALL be `{}`.

#### Scenario: Normalized values

- **WHEN** CO has the custom fields `lote` (text), `peso` (number), `cosecha` (date) and `cert` (link), and a farm of CO is sent with `locale=es` and `attributes` `{"lote": " L-204 ", "peso": "1.234,5", "cosecha": "15/03/2024", "cert": "https://example.org/c.pdf"}`
- **THEN** its `FarmData` has `attributes` `{"lote": "L-204", "peso": 1234.5, "cosecha": "2024-03-15", "cert": "https://example.org/c.pdf"}`

#### Scenario: No custom values

- **WHEN** a farm is sent without `attributes`
- **THEN** its `FarmData` has `attributes` `{}`

#### Scenario: Empty values are left out

- **WHEN** a farm of CO is sent with `attributes` `{"lote": "  ", "peso": null}` and neither field is required
- **THEN** its `FarmData` has `attributes` `{}`

### Requirement: The parse route validates each farm against its country's fields

`POST /farms/parse` SHALL validate each farm against the effective fields of the chosen report (`report-types`, "Uploads are validated against the chosen report") in the farm's `country`, as `GET /reports` returns them. Without `report`, that is the EUDR report, as `GET /fields` returns it: the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`. It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `productionDate`, `productionDateEnd`, `cropType`, `region` or `association` null, missing or blank, or `production` with its quantity or its unit null, missing or blank;
- an enabled `production` has a quantity and no unit (the field named is `production`);
- an enabled `productionDateEnd` has a value and `productionDate` is empty (the field named is `productionDate`);
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is neither one of the country's custom fields (in its catalogue, whether or not the chosen report has it) nor the key of one it deleted;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string the request's locale reads as a number (as the production quantity is read, see "Text numbers follow the request's locale"); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

These checks use the code `field_required` (see "Coded refusals of the parse route"). An enabled `production` with a unit and no quantity SHALL be read as no production: its `production` and `productionQuantityUnit` SHALL come back null, without a refusal. An enabled `cropType` left empty and not required SHALL come back null. The value of a deleted key SHALL be dropped from the farm, as a disabled field's, so a page loaded before the deletion still uploads. The production date, end date and quantity that are present SHALL be validated as before (see the `production-period` capability and "Text numbers follow the request's locale"). Invalid user input SHALL never make the route answer 500.

#### Scenario: A builtin made required

- **WHEN** CO's `fields.json` has `region` with `required: true`, and a farm `F01` of CO is sent without `region`
- **THEN** the API answers 400 and the message names `F01` and `region`

#### Scenario: A country without fields.json

- **WHEN** the same farm is sent with country EC, registered without a `fields.json`
- **THEN** the API answers 200, as before per-country fields

#### Scenario: A required production date left blank

- **WHEN** a farm `F07` of EC, which has no `fields.json`, is sent with `productionDate` `""`
- **THEN** the API answers 400 with the code `field_required` and params `{"farmId": "F07", "key": "productionDate", "field": "Fecha producción"}` for `locale=es`

#### Scenario: Optional production data left out

- **WHEN** CO's published `organico` has `productionDate`, `production` and `cropType` enabled with `required: false`, and a farm of CO is sent with `report=organico` and without `productionDate`, `productionQuantity`, `productionQuantityUnit` and `cropType`
- **THEN** the API answers 200 and the farm's `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` are null

#### Scenario: A quantity without its unit

- **WHEN** CO's `organico` has `production` enabled and not required, and a farm `F08` of CO is sent with `report=organico`, `productionQuantity` `12` and no `productionQuantityUnit`
- **THEN** the API answers 400 with the code `field_required` naming `F08` and `production`

#### Scenario: A unit without a quantity

- **WHEN** CO's `organico` has `production` enabled and not required, and a farm of CO is sent with `report=organico`, `productionQuantityUnit` `kg` and no `productionQuantity`
- **THEN** the API answers 200 and the farm's `production` and `productionQuantityUnit` are null

#### Scenario: An end date without a start date

- **WHEN** CO's `organico` has `productionDate` enabled and not required, and a farm `F09` of CO is sent with `report=organico`, `productionDateEnd` `2024-06-30` and no `productionDate`
- **THEN** the API answers 400 with the code `field_required` naming `F09` and `productionDate`

#### Scenario: A required custom field is missing

- **WHEN** CO has the custom field `lote` with `required: true`, and a farm `F02` of CO is sent with `attributes` `{"lote": ""}`
- **THEN** the API answers 400 and the message names `F02` and `lote`

#### Scenario: An unknown key

- **WHEN** a farm `F03` of CO is sent with `attributes` `{"color": "rojo"}` and CO has no custom field `color`
- **THEN** the API answers 400 and the message names `F03` and `color`

#### Scenario: A deleted key

- **WHEN** CO deleted the custom field `certificac` and a farm of CO is sent with `attributes` `{"certificac": "RFA-1"}`
- **THEN** the API answers 200 and the farm's `attributes` doesn't have `certificac`

#### Scenario: A number with a decimal comma

- **WHEN** CO has the number field `peso`, and a farm `F04` of CO is sent with `locale=en` and `attributes` `{"peso": "1,5"}`
- **THEN** the API answers 400 and the message names `F04` and `peso`

#### Scenario: A number in the wrong locale

- **WHEN** CO has the number field `peso`, and a farm `F04` of CO is sent with `locale=en` and `attributes` `{"peso": "1.234,5"}`
- **THEN** the API answers 400 and the message names `F04` and `peso`

#### Scenario: A link that is not http

- **WHEN** CO has the link field `cert`, and a farm `F05` of CO is sent with `attributes` `{"cert": "javascript:alert(1)"}`
- **THEN** the API answers 400 and the message names `F05` and `cert`

#### Scenario: A date that doesn't exist

- **WHEN** CO has the date field `cosecha`, and a farm `F06` of CO is sent with `attributes` `{"cosecha": "31/02/2024"}`
- **THEN** the API answers 400 and the message names `F06` and `cosecha`

#### Scenario: A number too large

- **WHEN** CO has the number field `peso`, and a farm of CO is sent with `peso` a JSON integer of 400 digits, or a string of 400 digits
- **THEN** the API answers 400, not 500

### Requirement: Disabled fields are dropped from the farm

A disabled builtin or custom field SHALL never make `POST /farms/parse` answer 400, whatever its value. Its value SHALL be dropped without being checked: a disabled `region`, `association` or `cropType` SHALL come back null; a disabled `production` SHALL come back with `production` and `productionQuantityUnit` null; a disabled `productionDate` SHALL come back with `productionPeriod` null, whatever the end date; a disabled `productionDateEnd` SHALL make the period a single date (`end` equal to `start`); and a disabled custom key SHALL be left out of `attributes`. `documents` can't be disabled: every farm's document links SHALL be checked.

#### Scenario: A disabled builtin

- **WHEN** CO's `fields.json` has `region` with `enabled: false`, and a farm of CO is sent with `region` `Cauca`
- **THEN** the API answers 200 and the farm's `region` is null

#### Scenario: A disabled production date with an invalid value

- **WHEN** CO's `productionDate` is disabled, and a farm of CO is sent with `productionDate` `soon` and `productionDateEnd` `later`
- **THEN** the API answers 200 and the farm's `productionPeriod` is null

#### Scenario: A disabled end date

- **WHEN** CO's `productionDateEnd` is disabled, and a farm of CO is sent with `productionDate` `2024-01-01` and `productionDateEnd` `2024-06-30`
- **THEN** the farm's `productionPeriod` is `{"start": "2024-01-01", "end": "2024-01-01"}`

#### Scenario: A disabled production with an invalid quantity

- **WHEN** CO's `production` is disabled, and a farm of CO is sent with `productionQuantity` `abc` and `productionQuantityUnit` `kg`
- **THEN** the API answers 200 and the farm's `production` and `productionQuantityUnit` are null

#### Scenario: Stored flags can't disable documents

- **WHEN** CO's `fields.json` has `documents` with `enabled: false`, and a farm of CO is sent with a document whose URL is `ftp://example.org/a`
- **THEN** the API answers 400 with the code `invalid_document_url`

#### Scenario: A disabled custom key

- **WHEN** CO has the custom field `lote` with `enabled: false`, and a farm of CO is sent with `attributes` `{"lote": "L-1"}`
- **THEN** the API answers 200 and the farm's `attributes` is `{}`

### Requirement: Delete a custom field

`DELETE /admin/reports/{report}/fields/{key}` on a custom field of the report `{report}` of the session's country, enabled or not, required or not, SHALL delete it from that report by replacing its entry, in place, with the tombstone `{"id": "<key>", "deleted": true}` (see the `admin-deletion` capability): in `fields.json` for `eudr`, in the report's `fields` in `reports.json` for any other report. No other report SHALL change. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields` for `{report}`. A core field SHALL be rejected with 400 saying that only its position can change. A builtin field SHALL be taken out of the report instead ("Take a builtin field out of a report"). A key that is not a field in the report, including a deleted one or another report's field, SHALL be answered with 404. The request SHALL NOT accept a country. Like every field admin write, it SHALL be rejected with 409 when the file it writes can't be read or, for `fields.json`, is invalid, without changing it.

A deleted field SHALL disappear from that report in `GET /reports` (and `GET /fields` for `eudr`) and `GET /admin/reports/{report}/fields`, and therefore from its template, reader, manual form, farm details, report and exports. `PUT`, `PATCH` and `DELETE /admin/reports/{report}/fields/{key}` SHALL answer 404 for it.

#### Scenario: Delete a certification field

- **WHEN** CO's EUDR report has the custom field `certificac` and a CO admin calls `DELETE /admin/reports/eudr/fields/certificac`
- **THEN** the response is 200 without `certificac` in `fields`, and `GET /fields?country=CO` doesn't list it

#### Scenario: Delete a field of another report

- **WHEN** CO's `organico` has the custom field `cert_org` and a CO admin calls `DELETE /admin/reports/organico/fields/cert_org`
- **THEN** `organico`'s entry has `{"id": "cert_org", "deleted": true}` at the field's position, `organico` no longer lists it, and CO's `fields.json` is byte for byte unchanged

#### Scenario: A builtin or core field

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/cropType`, `…/producer` or `…/documents`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: Deleting a field used by several reports

- **WHEN** CO's EUDR report and `organico` each have a custom field `lote` (each with its own definition) and a CO admin deletes `lote` from `organico`'s editor
- **THEN** `organico`'s entry has `{"id": "lote", "deleted": true}` at its position, and `fields.json` and every other report still list their own `lote`

#### Scenario: Another country's field

- **WHEN** EC has the custom field `lote`, CO has none, and a CO admin calls `DELETE /admin/reports/eudr/fields/lote`
- **THEN** the response is 404 and EC's `fields.json` is unchanged

#### Scenario: Another report's field

- **WHEN** CO's EUDR report has the custom field `lote` and a CO admin calls `DELETE /admin/reports/organico/fields/lote`
- **THEN** the response is 404 and neither file changes

#### Scenario: Deleted twice, or edited after deletion

- **WHEN** CO deleted `certificac` from `eudr` and a CO admin calls `DELETE`, `PUT` or `PATCH /admin/reports/eudr/fields/certificac`
- **THEN** the response is 404

### Requirement: Coded refusals of the field admin routes

When `POST /admin/reports/{report}/fields` or `PUT /admin/reports/{report}/fields/{key}` refuses a label, or `POST /admin/reports/{report}/fields` refuses a field over the cap of 10, the response SHALL be 400 with `detail` an object `{ "code", "message", "params" }`: `code` names the rule, `message` is the English sentence the route answered before this requirement, and `params` carries what the admin needs to understand it. The codes and their params SHALL be:

- `label_line_break`: no params.
- `label_fixed_header`: `field` (the key of the field whose fixed template header the label equals) and `name` (that header as the reader spells it).
- `label_geo_name`: `field` and `name` (the geo file name, as the import spells it).
- `label_export_name`: `name` (the property or header the exports write on their own).
- `label_used`: `field` (the key of the field whose label it repeats).
- `label_is_key`: `field` (the custom field whose key it equals).
- `custom_fields_cap`: `max` (10).

Every other refusal of the field admin routes SHALL keep its string `detail`. Both routes SHALL declare the 400 response in the OpenAPI, with `detail` either that object or a string.

#### Scenario: A label that is a geo file name

- **WHEN** a CO admin creates a field labelled «CANTIDAD» / «Quantity»
- **THEN** the response is 400 with `detail.code` `label_geo_name`, `detail.params` `{"field": "production", "name": "CANTIDAD"}`, and `detail.message` «The label is a geo file attribute name of field 'production'»

#### Scenario: Repeated label on edit

- **WHEN** CO has the custom fields `lote` and `certificac` («Certificación RFA» / «RFA certification») and a CO admin renames `lote` to «Certificación RFA»
- **THEN** the response is 400 with `detail.code` `label_used` and `detail.params.field` `certificac`

#### Scenario: Cap reached

- **WHEN** CO has 10 custom fields and a CO admin creates another
- **THEN** the response is 400 with `detail.code` `custom_fields_cap` and `detail.params.max` 10

#### Scenario: A refusal the UI prevents keeps its text

- **WHEN** a CO admin sends a type change for `lote`
- **THEN** the response is 400 with a string `detail`

### Requirement: Translated field refusals

When saving the field form is refused with a coded `detail` of «Coded refusals of the field admin routes», the form SHALL show «No se pudo guardar el campo.» followed by the code's own sentence in the admin's language, without the API's English message. A `field` param SHALL be shown as that field's label in the admin's language, taken from the country's fields the page loaded; a key the page doesn't know SHALL be shown as it is. A `name` param SHALL be shown as the API sent it. A refusal without a code, or with a code the web doesn't know, SHALL be shown as before: the translated sentence and the API's reason. Every sentence SHALL be in `es` and `en`.

#### Scenario: Geo file name in Spanish

- **WHEN** a CO admin, with the admin in Spanish, creates a field labelled «CANTIDAD» and the API answers `label_geo_name` with `field` `production` and `name` `CANTIDAD`
- **THEN** the form says «No se pudo guardar el campo. «CANTIDAD» es el nombre con que la app lee «Producción» en los archivos geográficos. Elige otro nombre.», with no English text

#### Scenario: Repeated label in English

- **WHEN** the admin is in English, CO has the custom field `certificac` («RFA certification»), and the API answers `label_used` with `field` `certificac`
- **THEN** the form says «The field couldn't be saved. The field «RFA certification» already uses this name. Choose another name.»

#### Scenario: Unknown code

- **WHEN** the API answers a coded `detail` whose code the web doesn't know
- **THEN** the form says the translated sentence and the API's English message, as before

### Requirement: A label can't equal a legacy fixed header

The fixed headers a label SHALL NOT equal (see "Rules shared by the field admin routes") SHALL include the legacy names the Excel reader still recognizes for a column, such as "coordenadas finca" for the coordinates column, with the same exception for a header of the field's own column. The refusal SHALL be the same 400 `label_fixed_header`, naming the field that owns the column and the clashing name as the reader spells it. The API's list of fixed headers, legacy names included, SHALL equal the web reader's, checked by a test.

#### Scenario: The legacy coordinates header

- **WHEN** a CO admin creates a field labelled "Coordenadas  Finca"
- **THEN** the response is 400 `label_fixed_header` naming the field `coordinates` and the name "coordenadas finca", and nothing is written

#### Scenario: The current coordinates header

- **WHEN** a CO admin relabels a custom field "coordenadas parcela" in Spanish
- **THEN** the response is 400 `label_fixed_header` naming the field `coordinates` and the name "coordenadas parcela"

### Requirement: Text numbers follow the request's locale

`POST /farms/parse` SHALL read a number sent as text (the production quantity, the area and each custom `number` value) in the format of the request's `locale`, after removing spaces:

- `es`: an optional `-`, digits, optionally grouped by `.` in threes after a first group of one to three digits that doesn't start with `0`, and an optional `,` followed by digits (`1234,5`, `1.234,5`, `3,50`); the points SHALL be removed and the comma SHALL be the decimal separator;
- `en`: an optional `-`, digits, optionally grouped by `,` in threes after a first group of one to three digits that doesn't start with `0`, and an optional `.` followed by digits (`1234.5`, `1,234.5`, `3.50`); the commas SHALL be removed and the point SHALL be the decimal separator.

A JSON number SHALL be taken as it is, in either locale. A text number in any other format SHALL be answered with 400, never 500, with a message that names the data (the production quantity, the area, or the custom field as in "The parse route validates each farm against its country's fields"), quotes the value and says how the request's locale writes decimals: with a comma and an optional point between thousands for `es` (`1.234,5`), with a point and an optional comma between thousands for `en` (`1,234.5`).

#### Scenario: The reported area

- **WHEN** a farm of CO is sent with `locale=es` and `area` `"3.50"`
- **THEN** the API answers 400 and the message names the area, quotes `3.50` and says that in Spanish decimals are written with a comma

#### Scenario: A decimal comma in Spanish

- **WHEN** a farm is sent with `locale=es` and `area` `"3,50"`
- **THEN** the API answers 200 and the farm's declared area is 3.5 ha

#### Scenario: Thousands in each locale

- **WHEN** a farm is sent once with `locale=es` and `productionQuantity` `"1.234,5"`, and once with `locale=en` and `"1,234.5"`
- **THEN** both answers have the production quantity 1234.5

#### Scenario: A decimal point in English

- **WHEN** a farm is sent with `locale=en` and `area` `"3.50"`
- **THEN** the API answers 200 and the farm's declared area is 3.5 ha

#### Scenario: A JSON number

- **WHEN** a farm is sent with `locale=es` and `productionQuantity` `3.5` as a JSON number
- **THEN** its production quantity is 3.5

#### Scenario: A zero-led group in Spanish

- **WHEN** a farm is sent with `locale=es` and `area` `"0.500"`
- **THEN** the API answers 400 with `invalid_area`, and the message quotes `0.500` and says that in Spanish decimals are written with a comma

#### Scenario: A zero-led group in English

- **WHEN** a farm is sent with `locale=en` and `productionQuantity` `"0,500"`
- **THEN** the API answers 400 with `invalid_production_quantity`

#### Scenario: A decimal below one

- **WHEN** a farm is sent once with `locale=es` and `area` `"0,5"`, and once with `locale=en` and `area` `"0.5"`
- **THEN** both answers have the declared area 0.5 ha

### Requirement: Coded refusals of the parse route

Every 400 of `POST /farms/parse` SHALL have `detail` an object `{ "code", "message", "params" }`: `code` names the rule, `message` is an English sentence that names the farm when the refusal is about one, and `params` carries the farm's ID as `farmId` (when the refusal is about one farm) and what the user needs to fix it. Echoed values SHALL be cut to 40 characters. The route SHALL declare this 400 in the OpenAPI. The codes and their params SHALL be:

- `invalid_locale`: `locale`.
- `duplicate_ids`: `ids` (the repeated IDs, joined with ", ").
- `too_many_farms_without_id`: `max` (10000).
- `invalid_production_date`, `invalid_production_date_end`: `farmId`, `value`.
- `production_end_before_start`: `farmId`, `start`, `end` (as `yyyy-mm-dd`).
- `invalid_production_quantity`, `invalid_area`, `invalid_country`: `farmId`, `value`.
- `production_quantity_out_of_range`, `area_out_of_range`: `farmId`, `value` (a negative or non-finite production quantity or area, see "Out-of-range area and production quantity are refused").
- `open_ring`: `farmId`.
- `coordinates_out_of_range`: `farmId`, `lng`, `lat`.
- `geometry_type_mismatch`: `farmId`, `declared` (the farm's `geometryType`), `actual` (the coordinates' type).
- `invalid_coordinates`: `farmId` (coordinates that can't be read for any other reason).
- `invalid_document_url`: `farmId`, `url`.
- `field_required`, `field_invalid_number`, `field_invalid_date`, `field_invalid_link`, `field_invalid_text`: `farmId`, `key`, `field` (the field's label in the request's locale).
- `field_too_long`: `farmId`, `key`, `field`, `max`.
- `too_many_attributes`: `farmId`, `count`, `max`.
- `unknown_attribute`: `farmId`, `key`.
- `polygon_generation_error`: `farmId`.
- `unknown_report`: `farmId`, `report` (the requested report id), `country` (the farm's country): the country has no published, valid report with that id.

The route SHALL refuse at the first problem, in the same order as before. Besides what it refused before, it SHALL refuse a negative or non-finite area or production quantity with the codes above, and a text number whose first group of thousands starts with `0` as a number in the wrong format (`invalid_area`, `invalid_production_quantity` or `field_invalid_number`), see "Text numbers follow the request's locale". A request whose JSON doesn't match the request model SHALL keep FastAPI's 422.

#### Scenario: The reported open ring

- **WHEN** a farm `OPEN-RING-01` is sent with the GeoJSON coordinates `[[[-74.0801, 4.6101], [-74.0795, 4.6096], [-74.0798, 4.6091], [-74.0806, 4.6094]]]`
- **THEN** the API answers 400 with `detail.code` `open_ring`, `detail.params.farmId` `OPEN-RING-01`, and a `detail.message` that names `OPEN-RING-01`

#### Scenario: A number that isn't one

- **WHEN** a farm `F02` is sent with `locale=es` and `area` `"3.50"`
- **THEN** the API answers 400 with the code `invalid_area` and params `{"farmId": "F02", "value": "3.50"}`

#### Scenario: A required custom field

- **WHEN** CO requires the custom field `lote` labelled "Lote", and a farm `F03` of CO is sent with `locale=es` and no `lote`
- **THEN** the API answers 400 with the code `field_required` and params `{"farmId": "F03", "key": "lote", "field": "Lote"}`

#### Scenario: Repeated IDs

- **WHEN** two farms are sent with the ID `F04`
- **THEN** the API answers 400 with the code `duplicate_ids` and `params.ids` `F04`

#### Scenario: Coordinates out of range

- **WHEN** a farm `F05` is sent with the WKT `POINT (200 10)`
- **THEN** the API answers 400 with the code `coordinates_out_of_range`, `params.farmId` `F05` and `params.lng` 200

#### Scenario: A negative area

- **WHEN** a farm `F06` is sent with `area` `"-3"`
- **THEN** the API answers 400 with the code `area_out_of_range` and params `{"farmId": "F06", "value": "-3"}`

#### Scenario: A report the country doesn't publish

- **WHEN** a farm `F01` of CO is sent with `report=organico` and CO's `organico` is unpublished
- **THEN** the API answers 400 with `detail.code` `unknown_report` and `detail.params` `{"farmId": "F01", "report": "organico", "country": "CO"}`

### Requirement: Out-of-range area and production quantity are refused

`POST /farms/parse` SHALL refuse, with 400, a farm whose area or production quantity is negative or not finite, whether it was sent as text or as a JSON number: with the code `area_out_of_range` or `production_quantity_out_of_range`, the params `farmId` and `value` (the value as sent, cut to 40 characters), and an English message that says it must be a positive, finite number. An area of 0 SHALL keep meaning the default point area, and a production quantity of 0 SHALL be accepted. A custom `number` field SHALL keep its own rules.

#### Scenario: A negative area

- **WHEN** a farm is sent with `locale=es` and `area` `"-3"`
- **THEN** the API answers 400 with `area_out_of_range`, `farmId` the farm's ID and `value` `-3`, never `polygon_generation_error`

#### Scenario: An overflowing production quantity

- **WHEN** a farm is sent with a `productionQuantity` of 400 nines as text
- **THEN** the API answers 400 with `production_quantity_out_of_range`, and `value` is its first 40 characters

#### Scenario: An overflowing area

- **WHEN** a farm is sent with an `area` of 400 nines as text
- **THEN** the API answers 400 with `area_out_of_range`, never 200 with a null area

#### Scenario: A negative JSON production quantity

- **WHEN** a farm is sent with `productionQuantity` the JSON number `-5`
- **THEN** the API answers 400 with `production_quantity_out_of_range`

#### Scenario: Zero

- **WHEN** a point is sent with `area` `0` and `productionQuantity` `0`
- **THEN** the API answers 200, the point has the default point area and the production quantity is 0

### Requirement: The production end date depends on the production date

In every report, `productionDateEnd` SHALL be effectively disabled whenever that report's `productionDate` is effectively disabled: `GET /fields`, `GET /reports`, `GET /admin/reports/{report}/fields` and `POST /farms/parse` SHALL treat it as `enabled: false`, `required: false` and `inReport: false`, whatever its stored flags, which SHALL be kept as stored (`fields.json` for `eudr`, the report's entry otherwise). A stored report with `productionDate` disabled and `productionDateEnd` enabled SHALL NOT be invalid. `PATCH /admin/reports/{report}/fields/productionDateEnd` with `enabled: true` SHALL be rejected with 400, and nothing SHALL change, while that report's `productionDate` is disabled. Disabling `productionDate` SHALL NOT change the stored entry of `productionDateEnd`, so enabling `productionDate` again brings the end date back as it was stored.

`PUT /admin/reports/{report}/fields/productionDateEnd` with `required: true` SHALL be rejected with 400, and nothing SHALL change, while that report's `productionDate` is not required. Symmetrically, `PUT /admin/reports/{report}/fields/productionDate` with `required: false` SHALL be rejected with 400, and nothing SHALL change, while that report's `productionDateEnd` is required. In the EUDR report `productionDate` is always enabled and required (see "Edit a field"), so these rules only bite in the other reports. The report editor SHALL lock the required switch of the field concerned, with the reason «Haz obligatoria primero la fecha de producción.» / «Make the production date required first.» on the end date's switch, and «Haz opcional primero la fecha de fin de producción.» / «Make the production end date optional first.» on the start date's switch.

#### Scenario: The start date disabled

- **WHEN** CO's `organico` lists `{"id": "productionDate", "enabled": false}` and `{"id": "productionDateEnd", "enabled": true, "required": true}`
- **THEN** `GET /reports?country=CO` returns `organico`'s `productionDateEnd` with `enabled: false`, `required: false` and `inReport: false`, and `organico` is not rejected

#### Scenario: Enabling the end date without the start date

- **WHEN** CO's `organico` has `productionDate` disabled and `productionDateEnd` stored disabled, and a CO admin patches `productionDateEnd` in `organico` with `enabled: true`
- **THEN** the response is 400 and CO's `reports.json` is unchanged

#### Scenario: Requiring the end date with an optional start date

- **WHEN** CO's `organico` has `productionDate` stored not required, and a CO admin puts `productionDateEnd` in `organico` with `required: true`
- **THEN** the response is 400 and CO's `reports.json` is unchanged, and the `productionDateEnd` row's required switch is off-limits with «Haz obligatoria primero la fecha de producción.»

#### Scenario: Making the start date optional with a required end date

- **WHEN** CO's `organico` has `productionDateEnd` stored required, and a CO admin puts `productionDate` in `organico` with `required: false`
- **THEN** the response is 400 and CO's `reports.json` is unchanged, and the `productionDate` row's required switch is off-limits with «Haz opcional primero la fecha de fin de producción.»

#### Scenario: The start date enabled again

- **WHEN** CO's `organico` has `productionDateEnd` stored enabled, and a CO admin disables `productionDate` in `organico` and then enables it again
- **THEN** `GET /admin/reports/organico/fields` returns `productionDateEnd` enabled, as stored

### Requirement: Add a builtin field to a report

`POST /admin/reports/{report}/fields/builtin` with `{"id": <builtin id>}` SHALL add a builtin field that is out of the report `{report}` of the session's country to it, enabled, not required and in the report, at the end of the report's list. For `eudr` it SHALL replace the field's entry in `fields.json` with `{"id": <id>, "enabled": true, "required": false, "in_report": true}` at the end of the file; for any other report it SHALL append that item to the report's `fields`. A field added again SHALL start with those flags and, for `region` and `association`, the default label. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields`. The route SHALL answer 400 when the field is already in the report, and when it is `productionDateEnd` while the report's `productionDate` is not enabled; 422 when `id` is not a builtin id; 404 for a report the country doesn't have; and 409 when the file it writes can't be read or, for `fields.json`, is invalid. Nothing SHALL be written on any refusal.

#### Scenario: Add the region to a new report

- **WHEN** `organico` has only the core fields and a CO admin posts `{"id": "region"}` to `/admin/reports/organico/fields/builtin`
- **THEN** the response lists `region` last in `fields`, enabled, not required and in the report, `availableBuiltins` no longer has it, and CO's `fields.json` is unchanged

#### Scenario: Already in the report

- **WHEN** a CO admin posts `{"id": "region"}` to `/admin/reports/eudr/fields/builtin` while `region` is in the EUDR report
- **THEN** the response is 400 and `fields.json` is unchanged

#### Scenario: The end date needs the start date

- **WHEN** `organico` doesn't have `productionDate` and a CO admin posts `{"id": "productionDateEnd"}` to it
- **THEN** the response is 400 and `organico`'s entry is unchanged

#### Scenario: Back into the EUDR report

- **WHEN** CO took `association` out of its EUDR report and a CO admin posts `{"id": "association"}` to `/admin/reports/eudr/fields/builtin`
- **THEN** `GET /fields?country=CO` returns `association` last, enabled, not required and in the report, and `fields.json` has no `removed` for it

### Requirement: Take a builtin field out of a report

`DELETE /admin/reports/{report}/fields/{key}` on a builtin field in the report `{report}` SHALL take it out of the report, so the report stops asking for it and showing it, and it can be added again ("Add a builtin field to a report"). For `eudr` it SHALL replace the field's entry in `fields.json`, in place, with `{"id": <id>, "enabled": false, "removed": true}`, dropping its label; for any other report it SHALL remove the field's item from the report's `fields`, its flags and label included. In `eudr`, `productionDate`, `production` and `cropType` SHALL be refused with 400 saying they are part of the EUDR minimum, and nothing SHALL be written. Every other report MAY take out any builtin field. A builtin field already out of the report SHALL answer 404. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields`. Taking out `productionDate` SHALL leave `productionDateEnd` in the report, disabled while `productionDate` is out ("The production end date depends on the production date").

#### Scenario: Take the region out of the EUDR report

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/region`
- **THEN** the response is 200 without `region` in `fields` and with it in `availableBuiltins`, `fields.json` has `{"id": "region", "enabled": false, "removed": true}` at its position, and `GET /fields?country=CO` returns `region` disabled

#### Scenario: The EUDR minimum stays

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/cropType`
- **THEN** the response is 400 saying it is part of the EUDR minimum, and `fields.json` is unchanged

#### Scenario: Take the crop type out of another report

- **WHEN** `organico` has `cropType` and a CO admin calls `DELETE /admin/reports/organico/fields/cropType`
- **THEN** `organico`'s entry no longer lists `cropType`, `GET /reports?country=CO` returns `organico`'s `cropType` disabled, and `fields.json` is unchanged

#### Scenario: Already out

- **WHEN** `organico` doesn't have `region` and a CO admin calls `DELETE /admin/reports/organico/fields/region`
- **THEN** the response is 404

