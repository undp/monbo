## ADDED Requirements

### Requirement: Delete a custom field

`DELETE /admin/fields/{key}` SHALL delete a custom field of the session's country, enabled or not, required or not, by replacing its entry in `fields.json` with the tombstone `{"id": "<key>", "deleted": true}` (see the `admin-deletion` capability). The response SHALL be 200 with the same body as `GET /admin/fields`. A core field SHALL be rejected with 400 saying that only its position can change, and a builtin field (`region`, `association`, `documents`) with 400 saying it can't be deleted and can be disabled instead. A key that is not a field of the session's country, including a deleted one, SHALL be answered with 404. The request SHALL NOT accept a country. Like every field admin write, it SHALL be rejected with 409 when the file can't be read or is invalid, without changing it.

A deleted field SHALL disappear from `GET /fields`, `GET /admin/fields` and therefore from the template, the reader, the manual form, the farm details, the report and the exports. `PUT` and `PATCH /admin/fields/{key}` SHALL answer 404 for it.

#### Scenario: Delete a certification field

- **WHEN** CO has the custom field `certificac` and a CO admin calls `DELETE /admin/fields/certificac`
- **THEN** the response is 200 without `certificac` in `fields`, and `GET /fields?country=CO` doesn't list it

#### Scenario: A builtin or core field

- **WHEN** a CO admin calls `DELETE /admin/fields/region` or `DELETE /admin/fields/producer`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: Another country's field

- **WHEN** EC has the custom field `lote`, CO has none, and a CO admin calls `DELETE /admin/fields/lote`
- **THEN** the response is 404 and EC's `fields.json` is unchanged

#### Scenario: Deleted twice, or edited after deletion

- **WHEN** CO deleted `certificac` and a CO admin calls `DELETE`, `PUT` or `PATCH /admin/fields/certificac`
- **THEN** the response is 404

## MODIFIED Requirements

### Requirement: Per-country fields file

In the per-country layout, each country folder MAY contain `fields.json`, a JSON list, read only through the storage module and under the same lock as `index.json`.

An entry with a `deleted` key SHALL be the tombstone of a deleted custom field: its `deleted` SHALL be `true` and its `id` SHALL follow the custom key rules below; a core or builtin id SHALL NOT be a tombstone. A tombstone SHALL NOT be a field of the country: it reserves its key (see the `admin-deletion` capability).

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
- a `documents` entry has a `label`;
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

### Requirement: Create a custom field

`POST /admin/fields` SHALL create a custom field in the session's country from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`). The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already used in the country's file, by an enabled, disabled or deleted field, equals, as the reader compares headers, the Spanish or English label of another field, or equals, compared the same way, a name the geo file import reads or a property the GeoJSON export writes on its own (see "Rules shared by the field admin routes"). The new field SHALL be enabled, not required, in the report, and SHALL be added at the end of the list. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the country already has 10 custom fields, disabled ones included and deleted ones not.

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"`
- **THEN** the response is 201 with `id: "certificac"`, `kind: "custom"`, `enabled: true`, `required: false`, `inReport: true`, and `GET /fields?country=CO` lists it last

#### Scenario: Key taken by a disabled field

- **WHEN** CO has a disabled custom field `lote` labelled "Lote de cosecha" and a CO admin creates a field labelled "Lote"
- **THEN** the new field gets `id: "lote_2"` and `lote` is unchanged

#### Scenario: Key taken by a deleted field

- **WHEN** CO deleted the custom field `certificac` and a CO admin creates a field labelled "Certificación RFA"
- **THEN** the new field gets `id: "certific_2"` and the tombstone of `certificac` is unchanged

#### Scenario: Key equal to another field's label

- **WHEN** CO has a custom field `variedad` labelled "Variedades" and a CO admin creates a field labelled "Variedades de café"
- **THEN** the new field gets `id: "variedad_2"`, not `variedades`

#### Scenario: Key equal to a geo file name

- **WHEN** a CO admin creates a field labelled "Cultivo." (Shapefile name `CULTIVO`), "Área (ha)" (`AREA_HA`) or "Status:" (the export's `status`)
- **THEN** the new field gets `id: "cultivo_2"`, `"area_ha_2"` or `"status_2"`

#### Scenario: Key equal to the results comment

- **WHEN** a CO admin creates a field labelled "Comentarios" and a farm's results comment is exported to Excel or GeoJSON in Spanish and uploaded again
- **THEN** the new field gets `id: "comentar_2"`, and the upload gives back the field's value, not the comment

#### Scenario: Eleventh custom field

- **WHEN** CO has 10 custom fields, 2 of them disabled, and a CO admin posts a new one
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

#### Scenario: A deletion frees a place

- **WHEN** CO has 10 custom fields, deletes one, and a CO admin posts a new one
- **THEN** the response is 201

### Requirement: Reorder a country's fields

`PUT /admin/fields` SHALL take `order`, the ids of every field of the session's country, core, builtin and custom, enabled or not, each exactly once, and SHALL store the fields in that order. A deleted field is not a field: its key SHALL NOT be part of `order`, and its tombstone SHALL be kept in the file after the fields. An `order` that misses a field, names an unknown or deleted one or repeats one SHALL be rejected with 400 naming the ids involved. The response SHALL be the same body as `GET /admin/fields`.

#### Scenario: Move a core field

- **WHEN** a CO admin puts an order with `cropType` right after `producer`
- **THEN** `GET /fields?country=CO` returns `cropType` right after `producer` and every other field in the order sent

#### Scenario: Stale order

- **WHEN** CO gained a custom field after the admin's page loaded and the admin puts an order without it
- **THEN** the response is 400 naming the missing field, and the order is unchanged

#### Scenario: Reorder after a deletion

- **WHEN** CO deleted `certificac` and a CO admin puts an order of every remaining field
- **THEN** the response is 200, and CO's `fields.json` keeps `{"id": "certificac", "deleted": true}`

#### Scenario: Order naming a deleted field

- **WHEN** CO deleted `certificac` (in another tab) and a CO admin puts an order that still includes it
- **THEN** the response is 400 naming `certificac` as unknown, and the order is unchanged

### Requirement: The parse route validates each farm against its country's fields

`POST /farms/parse` SHALL validate each farm against the effective fields of the farm's `country`, as `GET /fields` returns them (the default configuration in the flat layout, for an unregistered or disabled country, and for a missing or invalid `fields.json`). It SHALL answer 400, with a message that names the farm's ID and the field (its key and its label in the request's locale), when:

- a builtin field whose effective `required` is true is empty: `region` or `association` null, missing or blank, or `documents` an empty list;
- a custom field whose effective `required` is true is empty;
- `attributes` has more than 10 entries, or a key that is neither one of the country's custom fields nor the key of one it deleted;
- a custom value doesn't match its field's type:
  - `number`: a JSON number, or a string the request's locale reads as a number (as the production quantity is read); it SHALL be finite;
  - `date`: a string in the production-date formats (`yyyy-mm-dd` or `dd/mm/yyyy`) naming a day that exists;
  - `link`: a string that is an `http` or `https` URL with a host;
  - `text`: a string;
- a custom string value is longer than its cap: 500 characters for `text` once trimmed, and 2048 characters for any other value as sent.

The value of a deleted key SHALL be dropped from the farm, as a disabled field's, so a page loaded before the deletion still uploads. The core fields SHALL be validated as before this requirement. Invalid user input SHALL never make the route answer 500.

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

#### Scenario: A deleted key

- **WHEN** CO deleted the custom field `certificac` and a farm of CO is sent with `attributes` `{"certificac": "RFA-1"}`
- **THEN** the API answers 200 and the farm's `attributes` doesn't have `certificac`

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
