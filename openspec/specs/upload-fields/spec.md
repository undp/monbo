# upload-fields Specification

## Purpose
TBD - created by archiving change add-upload-fields-registry. Update Purpose after archive.
## Requirements
### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `productionDate`, `productionDateEnd`, `production` (quantity and unit), `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `cropType`. Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer`, `productionDate`, `production`, `coordinates` and `cropType`, not required for `id`, `productionDateEnd` and `area`.
- **builtin**: `region`, `association` and `documents` (three document name/link pairs). Each SHALL have `enabled`, `required` and `in_report`.
- **custom**: a field created by a country's admin, identified by its `key`.

The order of the list SHALL be the order of the template, the report and the exports. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the eight core fields and three builtin fields are each present exactly once, and no field has a `visibleInTable` property

### Requirement: Per-country fields file

In the per-country layout, each country folder MAY contain `fields.json`, a JSON list, read only through the storage module and under the same lock as `index.json`.

An entry whose `id` is a core id SHALL only set that field's position: any other key SHALL be ignored. An entry whose `id` is a builtin id MAY set:

- `enabled`, `required` and `in_report` as booleans; a missing one takes the builtin's default;
- `label`, with `es` and `en` of 1 to 60 characters, only for `region` and `association`.

Any other entry SHALL be a custom field with:

- `id` (its key) matching `^[a-z][a-z0-9_]{0,9}$` and not one of `id`, `area`, `country`, `croptype`, `documents`, `producer`, `production`, `region`;
- `type`: `text`, `number`, `date` or `link`;
- `label`, with `es` and `en` of 1 to 60 characters;
- an optional `example`, with `es` and `en` of 1 to 100 characters;
- optional boolean flags defaulting to `enabled: true`, `required: false` and `in_report: true`.

Values SHALL be validated strictly: a string or a number SHALL NOT count as a boolean. Unknown keys SHALL be ignored. Core and builtin fields missing from the file SHALL be appended after the listed ones, in default order, with their default flags, and SHALL NOT count as a problem.

#### Scenario: Reordering and a custom field

- **WHEN** CO's `fields.json` lists `region` first, then a custom `lote` of type `text`, then the remaining fields
- **THEN** `GET /fields?country=CO` returns `region` first, then `lote` with `kind: "custom"`, `type: "text"` and its labels, then the remaining fields in file order

#### Scenario: Partial file

- **WHEN** CO's `fields.json` only lists `{"id": "association", "required": true}` and `{"id": "cropType"}`
- **THEN** the response starts with `association` (required) and `cropType`, and continues with the other core and builtin fields in default order with default flags

#### Scenario: Core fields can't be changed

- **WHEN** CO's `fields.json` contains `{"id": "producer", "enabled": false, "required": false, "in_report": false, "label": {"es": "Socio", "en": "Member"}}`
- **THEN** `producer` is returned enabled, required, in the report and with its default labels, at the position of that entry

### Requirement: All-or-nothing validation

The fields file SHALL be invalid when any of these holds:

- it is not valid JSON or not a list;
- an entry breaks a rule of the per-country fields file;
- a `documents` entry has a `label`;
- an `id` appears more than once;
- it holds more than 10 custom entries, disabled ones included.

An invalid file SHALL make the country use the whole default configuration. For every problem, the storage module SHALL log an error naming the file and the reason, and SHALL keep the list of problems readable for the admin, without the storage path. An I/O error while reading SHALL make that read use the default configuration. It SHALL NOT be cached, and the next read SHALL retry. A missing file SHALL mean the default configuration, with no problem.

#### Scenario: One invalid entry

- **WHEN** CO's `fields.json` disables `region` and contains a custom field with `type: "list"`
- **THEN** `GET /fields?country=CO` returns the default configuration, with `region` enabled, and an error names the entry and its type

#### Scenario: Too many custom fields

- **WHEN** CO's `fields.json` contains 11 valid custom fields, 3 of them disabled
- **THEN** the default configuration is returned and an error says the limit is 10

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
- **required:** only the core required fields;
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

`GET /fields?country=CC` SHALL return a country's full effective field list in order, core, builtin and custom alike, disabled ones included. Each field SHALL carry:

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

`POST /farms/parse` SHALL validate each farm against the effective fields of the farm's `country`, as `GET /fields` returns them (the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`). It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `region` or `association` null, missing or blank, or `documents` an empty list;
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is not one of the country's custom fields;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string the request's locale reads as a number (as the production quantity is read); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

The core fields SHALL be validated as before this requirement. Invalid user input SHALL never make the route answer 500.

#### Scenario: A builtin made required

- **WHEN** CO's `fields.json` has `region` with `required: true`, and a farm `F01` of CO is sent without `region`
- **THEN** the API answers 400 and the message names `F01` and `region`

#### Scenario: A country without fields.json

- **WHEN** the same farm is sent with country EC, registered without a `fields.json`
- **THEN** the API answers 200, as before per-country fields

#### Scenario: A required custom field is missing

- **WHEN** CO has the custom field `lote` with `required: true`, and a farm `F02` of CO is sent with `attributes` `{"lote": ""}`
- **THEN** the API answers 400 and the message names `F02` and `lote`

#### Scenario: An unknown key

- **WHEN** a farm `F03` of CO is sent with `attributes` `{"color": "rojo"}` and CO has no custom field `color`
- **THEN** the API answers 400 and the message names `F03` and `color`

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

A disabled builtin or custom field SHALL never make `POST /farms/parse` answer 400, whatever its value. Its value SHALL be dropped: a disabled `region` or `association` SHALL come back null, disabled `documents` SHALL come back `[]` without their links being checked, and a disabled custom key SHALL be left out of `attributes`.

#### Scenario: A disabled builtin

- **WHEN** CO's `fields.json` has `documents` with `enabled: false`, and a farm of CO is sent with a document whose URL is `ftp://example.org/a`
- **THEN** the API answers 200 and the farm's `documents` is `[]`

#### Scenario: A disabled custom key

- **WHEN** CO has the custom field `lote` with `enabled: false`, and a farm of CO is sent with `attributes` `{"lote": "L-1"}`
- **THEN** the API answers 200 and the farm's `attributes` is `{}`

