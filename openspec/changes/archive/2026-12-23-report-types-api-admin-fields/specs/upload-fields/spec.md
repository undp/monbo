## MODIFIED Requirements


### Requirement: List a country's fields for administration

`GET /admin/reports/{report}/fields` SHALL return, for the report `{report}` of the country of the admin's session only, the same effective field list in order as that report has in `GET /reports` (for `eudr`, the list of `GET /fields`), published or not, disabled fields included, together with `isDefault` (true when the country has no `fields.json` or it is invalid or unreadable), `readable` (false when `fields.json` can't be read or parsed as a JSON list), `errors` (the problems of `fields.json`, without the storage path) and `customFieldsMax` (10). The request SHALL NOT accept a country. A report the country doesn't have, has deleted or whose entry was rejected SHALL answer 404.

#### Scenario: No file

- **WHEN** CO has no `fields.json` and a CO admin calls `GET /admin/reports/eudr/fields`
- **THEN** the response is 200 with the default configuration, `isDefault: true`, `readable: true` and no errors

#### Scenario: Invalid file reported

- **WHEN** CO's `fields.json` has a custom field with `type: "list"`
- **THEN** the response has the default configuration, `isDefault: true`, `readable: true`, and an error that names the entry and its type

#### Scenario: Another report's fields

- **WHEN** CO has the unpublished report `organico` with only the core fields and a CO admin calls `GET /admin/reports/organico/fields`
- **THEN** the response lists every catalogue field, the five core fields enabled and every other one with `enabled: false`

#### Scenario: The old route is gone

- **WHEN** a CO admin calls `GET /admin/fields`
- **THEN** the API answers 404

### Requirement: Create a custom field

`POST /admin/reports/{report}/fields` SHALL create a custom field in the session's country's catalogue (`fields.json`), from the editor of the report `{report}`, from `label` (`es` and `en`), `type` (`text`, `number`, `date` or `link`) and an optional `example` (`es` and `en`). The request SHALL NOT accept a key: the API SHALL make it from the Spanish label, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 10 characters ("Certificación RFA" → `certificac`), SHALL use `field` when the label has no letter to start one with, and SHALL add `_2`, `_3` and so on (shortening the base to stay within 10 characters) when the key is reserved, is a core or builtin id in any case, is already used in the country's `fields.json`, by an enabled, disabled or deleted field, equals, as the reader compares headers, the Spanish or English label of another field, or equals, compared the same way, a name the geo file import reads or a property the GeoJSON export writes on its own (see "Rules shared by the field admin routes"). The new field SHALL be enabled, not required and in the report in `{report}`, and SHALL be added at the end of that report's list. In every other report it SHALL be out (disabled): when `{report}` is not `eudr`, its `fields.json` entry SHALL be stored with `enabled: false`, so it is out of the EUDR report. Its key, type, labels and example SHALL be shared by every report of the country. The response SHALL be 201 with the field and its key. The request SHALL be rejected with 400 when the country already has 10 custom fields, counted over its whole catalogue (every report, disabled ones included, deleted ones not).

#### Scenario: Create a certification field

- **WHEN** a CO admin posts `label: {"es": "Certificación RFA", "en": "RFA certification"}` and `type: "text"` to `/admin/reports/eudr/fields`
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

- **WHEN** a CO admin creates a field labelled "Justificaciones" and a farm's justification is exported to Excel or GeoJSON in Spanish and uploaded again
- **THEN** the new field gets `id: "justificac"`, and the upload gives back the field's value, not the justification

#### Scenario: Eleventh custom field

- **WHEN** CO has 10 custom fields, 2 of them disabled, and a CO admin posts a new one
- **THEN** the response is 400 saying the limit is 10, and the file is unchanged

#### Scenario: A deletion frees a place

- **WHEN** CO has 10 custom fields, deletes one, and a CO admin posts a new one
- **THEN** the response is 201

#### Scenario: Created from another report

- **WHEN** a CO admin posts the label «N° de lote» / "Lot number" and `type: "text"` to `/admin/reports/organico/fields`
- **THEN** `organico` lists `lote` enabled, last and optional, CO's `fields.json` has `lote` with `enabled: false`, and `GET /fields?country=CO` returns `lote` disabled

### Requirement: Edit a field

`PUT /admin/reports/{report}/fields/{key}` SHALL update a builtin or custom field's `required` and `inReport` in the report `{report}` only, and its `label` and `example` where the field has them in the country's catalogue, for every report, as a partial update: a property the body omits SHALL keep its stored value, so `required`, `inReport`, `label` and `example` are all optional, and an explicit `null` for `required` or `inReport` SHALL be rejected with 422. A custom field SHALL have a label (`label: null` is 400) and MAY have an example (`example: null` removes it); `region` and `association` MAY have a label (`label: null` restores the default label, and SHALL be rejected with 400 naming the other field when another field already uses that default label in either language); `productionDate`, `productionDateEnd`, `production` and `cropType` SHALL have neither (a `label` or an `example` is 400). A `type` different from the stored one SHALL be rejected with 400, since the type is fixed at creation. `enabled` (whether the field is in the report `{report}`) SHALL change only through `PATCH /admin/reports/{report}/fields/{key}` with `{"enabled": <bool>}`; enabling a field the report doesn't list SHALL add it at the end of the report's list. That route SHALL refuse to enable `productionDateEnd` while `productionDate` is disabled (see "The production end date depends on the production date"). Both SHALL reject a core field with 400 saying that only its position can change, and SHALL answer 404 for a key that is not a field of the session's country or a report it doesn't have. In the EUDR report, `productionDate`, `production` and `cropType` SHALL stay enabled, required and in the report: `PATCH` with `enabled: false`, and `PUT` with `required: false` or `inReport: false`, on one of them in `eudr` SHALL be rejected with 400 saying it is part of the EUDR minimum, and nothing SHALL be written. The same changes SHALL be accepted in any other report.

#### Scenario: Make a custom field required

- **WHEN** CO has the custom field `certificac` in its EUDR report and `organico`, and a CO admin puts its labels with `required: true` in `eudr`
- **THEN** `GET /fields?country=CO` returns `certificac` required, `organico`'s `certificac` keeps its own `required`, and `GET /fields?country=EC` is unchanged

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
- **THEN** `GET /admin/reports/organico/fields` returns `cropType` enabled, not required and out of the report, and neither `fields.json` nor the stored entry gets a `label`

#### Scenario: Disable the production

- **WHEN** a CO admin patches `production` in `organico` with `enabled: false`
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

- **WHEN** a CO admin puts `region` in `organico` with the label «Departamento» / "Department"
- **THEN** `region` is labelled «Departamento» in `fields.json` and in every report of CO

#### Scenario: Adding a field to a report

- **WHEN** `organico` doesn't list `region` and a CO admin patches `region` in `organico` with `enabled: true`
- **THEN** `organico` lists `region` last among its fields, enabled, not required and in the report

### Requirement: Reorder a country's fields

`PUT /admin/reports/{report}/fields` SHALL take `order`, the ids of every field of the report `{report}` of the session's country (every field of the catalogue), core, builtin and custom, enabled or not, each exactly once, and SHALL store that report's fields in that order, without changing the order of any other report. For `eudr` the order SHALL be stored in `fields.json`; for any other report, in its `reports.json` entry, every field listed, the ones out of the report as `{"id": <id>, "enabled": false}`. A deleted field is not a field: its key SHALL NOT be part of `order`, and its tombstone SHALL be kept in `fields.json` after the fields. An `order` that misses a field, names an unknown or deleted one or repeats one SHALL be rejected with 400 naming the ids involved. The response SHALL be the same body as `GET /admin/reports/{report}/fields`.

#### Scenario: Move a core field

- **WHEN** a CO admin puts an order of `eudr` with `cropType` right after `producer`
- **THEN** `GET /fields?country=CO` returns `cropType` right after `producer` and every other field in the order sent, and `organico`'s order is unchanged

#### Scenario: Stale order

- **WHEN** CO gained a custom field after the admin's page loaded and the admin puts an order without it
- **THEN** the response is 400 naming the missing field, and the order is unchanged

#### Scenario: Reorder after a deletion

- **WHEN** CO deleted `certificac` and a CO admin puts an order of every remaining field
- **THEN** the response is 200, and CO's `fields.json` keeps `{"id": "certificac", "deleted": true}`

#### Scenario: Order naming a deleted field

- **WHEN** CO deleted `certificac` (in another tab) and a CO admin puts an order that still includes it
- **THEN** the response is 400 naming `certificac` as unknown, and the order is unchanged

#### Scenario: Each report keeps its own order

- **WHEN** a CO admin puts an order of `organico` with `region` first
- **THEN** `organico`'s fields start with `region`, and `GET /fields?country=CO` keeps its order

### Requirement: Delete a custom field

`DELETE /admin/reports/{report}/fields/{key}` SHALL delete a custom field of the session's country's catalogue, from the editor of any of its reports, enabled or not, required or not, by replacing its entry in `fields.json` with the tombstone `{"id": "<key>", "deleted": true}` (see the `admin-deletion` capability), and SHALL remove its entry from every report of `reports.json` that lists it: the field leaves every report of the country. The response SHALL be 200 with the same body as `GET /admin/reports/{report}/fields` for `{report}`. A core field SHALL be rejected with 400 saying that only its position can change, and a builtin field (`productionDate`, `productionDateEnd`, `production`, `cropType`, `region`, `association`) with 400 saying it can't be deleted and can be disabled instead. A key that is not a field of the session's country, including a deleted one, SHALL be answered with 404. The request SHALL NOT accept a country. Like every field admin write, it SHALL be rejected with 409 when the file can't be read or is invalid, without changing it.

A deleted field SHALL disappear from `GET /fields`, `GET /reports`, every `GET /admin/reports/{report}/fields` and therefore from the template, the reader, the manual form, the farm details, the report and the exports. `PUT` and `PATCH /admin/reports/{report}/fields/{key}` SHALL answer 404 for it in every report.

#### Scenario: Delete a certification field

- **WHEN** CO has the custom field `certificac` and a CO admin calls `DELETE /admin/reports/eudr/fields/certificac`
- **THEN** the response is 200 without `certificac` in `fields`, and `GET /fields?country=CO` doesn't list it

#### Scenario: A builtin or core field

- **WHEN** a CO admin calls `DELETE /admin/reports/eudr/fields/region`, `…/cropType`, `…/producer` or `…/documents`
- **THEN** the response is 400 and CO's `fields.json` is unchanged

#### Scenario: Another country's field

- **WHEN** EC has the custom field `lote`, CO has none, and a CO admin calls `DELETE /admin/reports/eudr/fields/lote`
- **THEN** the response is 404 and EC's `fields.json` is unchanged

#### Scenario: Deleted twice, or edited after deletion

- **WHEN** CO deleted `certificac` and a CO admin calls `DELETE`, `PUT` or `PATCH /admin/reports/eudr/fields/certificac` or `/admin/reports/organico/fields/certificac`
- **THEN** the response is 404

#### Scenario: Deleting a field used by several reports

- **WHEN** CO's `lote` is enabled in `eudr` and in `organico`, and a CO admin deletes it from `organico`'s editor
- **THEN** `fields.json` has `{"id": "lote", "deleted": true}` at its position, `organico`'s entry no longer lists `lote`, and neither `GET /fields?country=CO` nor `GET /reports?country=CO` lists it in any report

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
