## ADDED Requirements

### Requirement: The production end date depends on the production date

`productionDateEnd` SHALL be effectively disabled whenever `productionDate` is effectively disabled: `GET /fields`, `GET /admin/fields` and `POST /farms/parse` SHALL treat it as `enabled: false`, `required: false` and `inReport: false`, whatever its stored flags, which SHALL be kept in the file. A stored file with `productionDate` disabled and `productionDateEnd` enabled SHALL NOT be invalid. `PATCH /admin/fields/productionDateEnd` with `enabled: true` SHALL be rejected with 400, and the file SHALL NOT change, while `productionDate` is disabled. Disabling `productionDate` SHALL NOT change the stored entry of `productionDateEnd`, so enabling `productionDate` again brings the end date back as it was stored.

#### Scenario: The start date disabled

- **WHEN** CO's `fields.json` has `{"id": "productionDate", "enabled": false}` and `{"id": "productionDateEnd", "enabled": true, "required": true}`
- **THEN** `GET /fields?country=CO` returns `productionDateEnd` with `enabled: false`, `required: false` and `inReport: false`, and the file is not reported as invalid

#### Scenario: Enabling the end date without the start date

- **WHEN** CO's `productionDate` is disabled, its `productionDateEnd` is stored disabled, and a CO admin patches `productionDateEnd` with `enabled: true`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: The start date enabled again

- **WHEN** CO's `productionDateEnd` is stored enabled, a CO admin disables `productionDate` and then enables it again
- **THEN** `GET /fields?country=CO` returns `productionDateEnd` enabled, as stored

## MODIFIED Requirements

### Requirement: Field kinds

A country's upload fields SHALL be an ordered list in which every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `coordinates` (the coordinates format, geometry type and coordinates columns), `area` and `documents` (three document name/link pairs). Core fields SHALL always be enabled and always in the report, SHALL keep their default labels, and SHALL have fixed required flags: required for `producer` and `coordinates`, not required for `id`, `area` and `documents`.
- **builtin**: `productionDate`, `productionDateEnd`, `production` (quantity and unit), `cropType`, `region` and `association`. Each SHALL have `enabled`, `required` and `in_report`. Only `region` and `association` SHALL have a label of their own; the other builtin fields SHALL keep their default labels.
- **custom**: a field created by a country's admin, identified by its `key`.

The order of the list SHALL be the order of the template's columns and of the Excel export's columns. In the report and the GeoJSON export, the farm's own data, `region` and `association` keep a fixed place, and the custom fields follow the list's order; the farm details show the configurable fields in the list's order. No field SHALL carry a visible-in-tables flag.

#### Scenario: Kinds in a response

- **WHEN** `GET /fields?country=CO` answers
- **THEN** every field carries `kind` `core`, `builtin` or `custom`, the five core fields and six builtin fields are each present exactly once, and no field has a `visibleInTable` property

#### Scenario: The production fields are builtin

- **WHEN** `GET /fields?country=CO` answers
- **THEN** `productionDate`, `productionDateEnd`, `production` and `cropType` have `kind: "builtin"`, and `documents` has `kind: "core"`, `enabled: true`, `required: false` and `inReport: true`

### Requirement: Per-country fields file

In the per-country layout, each country folder MAY contain `fields.json`, a JSON list, read only through the storage module and under the same lock as `index.json`.

An entry with a `deleted` key SHALL be the tombstone of a deleted custom field: its `deleted` SHALL be `true` and its `id` SHALL follow the custom key rules below; a core or builtin id SHALL NOT be a tombstone. A tombstone SHALL NOT be a field of the country: it reserves its key (see the `admin-deletion` capability).

An entry whose `id` is a core id SHALL only set that field's position: any other key SHALL be ignored, `enabled`, `required`, `in_report` and `label` included. An entry whose `id` is a builtin id MAY set:

- `enabled`, `required` and `in_report` as booleans; a missing one takes the builtin's default (`enabled: true` and `in_report: true` for every builtin; `required: true` for `productionDate`, `production` and `cropType`, and `required: false` for `productionDateEnd`, `region` and `association`);
- `label`, with `es` and `en` of 1 to 60 characters, only for `region` and `association`.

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

### Requirement: Edit a field

`PUT /admin/fields/{key}` SHALL update a builtin or custom field's `required` and `inReport`, and its `label` and `example` where the field has them, as a partial update: a property the body omits SHALL keep its stored value, so `required`, `inReport`, `label` and `example` are all optional, and an explicit `null` for `required` or `inReport` SHALL be rejected with 422. A custom field SHALL have a label (`label: null` is 400) and MAY have an example (`example: null` removes it); `region` and `association` MAY have a label (`label: null` restores the default label, and SHALL be rejected with 400 naming the other field when another field already uses that default label in either language); `productionDate`, `productionDateEnd`, `production` and `cropType` SHALL have neither (a `label` or an `example` is 400). A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` SHALL change only through `PATCH /admin/fields/{key}` with `{"enabled": <bool>}`, which SHALL refuse to enable `productionDateEnd` while `productionDate` is disabled (see "The production end date depends on the production date"). Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field of the session's country.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` and a CO admin puts its labels with `required: true`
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

- **WHEN** a CO admin puts `cropType` with `required: false` and then with `inReport: false`
- **THEN** `GET /fields?country=CO` returns `cropType` enabled, not required and out of the report, and the stored entry has no `label`

#### Scenario: Disable the production

- **WHEN** a CO admin patches `production` with `enabled: false`
- **THEN** `GET /fields?country=CO` returns `production` with `enabled: false`, `required: false` and `inReport: false`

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

### Requirement: The parse route validates each farm against its country's fields

`POST /farms/parse` SHALL validate each farm against the effective fields of the farm's `country`, as `GET /fields` returns them (the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`). It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `productionDate`, `productionDateEnd`, `cropType`, `region` or `association` null, missing or blank, or `production` with its quantity or its unit null, missing or blank;
- an enabled `production` has a quantity and no unit (the field named is `production`);
- an enabled `productionDateEnd` has a value and `productionDate` is empty (the field named is `productionDate`);
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is neither one of the country's custom fields nor the key of one it deleted;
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

- **WHEN** CO's `fields.json` has `productionDate`, `production` and `cropType` with `required: false`, and a farm of CO is sent without `productionDate`, `productionQuantity`, `productionQuantityUnit` and `cropType`
- **THEN** the API answers 200 and the farm's `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` are null

#### Scenario: A quantity without its unit

- **WHEN** CO's `production` is enabled and not required, and a farm `F08` of CO is sent with `productionQuantity` `12` and no `productionQuantityUnit`
- **THEN** the API answers 400 with the code `field_required` naming `F08` and `production`

#### Scenario: A unit without a quantity

- **WHEN** CO's `production` is enabled and not required, and a farm of CO is sent with `productionQuantityUnit` `kg` and no `productionQuantity`
- **THEN** the API answers 200 and the farm's `production` and `productionQuantityUnit` are null

#### Scenario: An end date without a start date

- **WHEN** CO's `productionDate` is enabled and not required, and a farm `F09` of CO is sent with `productionDateEnd` `2024-06-30` and no `productionDate`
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

`DELETE /admin/fields/{key}` SHALL delete a custom field of the session's country, enabled or not, required or not, by replacing its entry in `fields.json` with the tombstone `{"id": "<key>", "deleted": true}` (see the `admin-deletion` capability). The response SHALL be 200 with the same body as `GET /admin/fields`. A core field SHALL be rejected with 400 saying that only its position can change, and a builtin field (`productionDate`, `productionDateEnd`, `production`, `cropType`, `region`, `association`) with 400 saying it can't be deleted and can be disabled instead. A key that is not a field of the session's country, including a deleted one, SHALL be answered with 404. The request SHALL NOT accept a country. Like every field admin write, it SHALL be rejected with 409 when the file can't be read or is invalid, without changing it.

A deleted field SHALL disappear from `GET /fields`, `GET /admin/fields` and therefore from the template, the reader, the manual form, the farm details, the report and the exports. `PUT` and `PATCH /admin/fields/{key}` SHALL answer 404 for it.

#### Scenario: Delete a certification field

- **WHEN** CO has the custom field `certificac` and a CO admin calls `DELETE /admin/fields/certificac`
- **THEN** the response is 200 without `certificac` in `fields`, and `GET /fields?country=CO` doesn't list it

#### Scenario: A builtin or core field

- **WHEN** a CO admin calls `DELETE /admin/fields/region`, `DELETE /admin/fields/cropType`, `DELETE /admin/fields/producer` or `DELETE /admin/fields/documents`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: Another country's field

- **WHEN** EC has the custom field `lote`, CO has none, and a CO admin calls `DELETE /admin/fields/lote`
- **THEN** the response is 404 and EC's `fields.json` is unchanged

#### Scenario: Deleted twice, or edited after deletion

- **WHEN** CO deleted `certificac` and a CO admin calls `DELETE`, `PUT` or `PATCH /admin/fields/certificac`
- **THEN** the response is 404
